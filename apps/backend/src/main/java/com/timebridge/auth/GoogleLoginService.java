package com.timebridge.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timebridge.security.TokenAuthenticationFilter;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GoogleLoginService {
    private final JdbcClient jdbcClient;
    private final AuthService authService;
    private final ObjectMapper objectMapper;
    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final String frontendUrl;
    private final SecureRandom secureRandom = new SecureRandom();

    public GoogleLoginService(JdbcClient jdbcClient, AuthService authService,
            @Value("${timebridge.oauth.google.client-id:}") String clientId,
            @Value("${timebridge.oauth.google.client-secret:}") String clientSecret,
            @Value("${timebridge.oauth.google.redirect-uri:}") String redirectUri,
            @Value("${timebridge.frontend-url:http://localhost:7777}") String frontendUrl) {
        this.jdbcClient = jdbcClient;
        this.authService = authService;
        this.objectMapper = new ObjectMapper();
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.redirectUri = redirectUri;
        this.frontendUrl = frontendUrl;
    }

    public StartResponse start(String requestedClientType) {
        if (clientId.isBlank() || clientSecret.isBlank() || redirectUri.isBlank()) {
            return new StartResponse(null, true,
                    "Configure as credenciais Google OAuth no ambiente antes de continuar.");
        }
        String clientType = "DESKTOP".equalsIgnoreCase(requestedClientType) ? "DESKTOP" : "WEB";
        String state = randomValue();
        jdbcClient.sql("""
                INSERT INTO auth_oauth_states (state_hash, provider, client_type, expires_at)
                VALUES (:stateHash, 'GOOGLE', :clientType, :expiresAt)
                """).param("stateHash", TokenAuthenticationFilter.sha256(state)).param("clientType", clientType)
                .param("expiresAt", java.sql.Timestamp.from(Instant.now().plusSeconds(600))).update();
        String authorizationUrl = "https://accounts.google.com/o/oauth2/v2/auth?client_id="
                + encode(clientId) + "&redirect_uri=" + encode(redirectUri)
                + "&response_type=code&prompt=select_account&scope="
                + encode("openid email profile") + "&state=" + encode(state);
        return new StartResponse(authorizationUrl, false, "Escolha sua conta Google para continuar.");
    }

    public boolean isPendingState(String state) {
        if (state == null || state.isBlank()) return false;
        return jdbcClient.sql("""
                SELECT count(*) FROM auth_oauth_states
                WHERE state_hash = :stateHash AND provider = 'GOOGLE'
                  AND oauth_completed_at IS NULL AND expires_at > now()
                """).param("stateHash", TokenAuthenticationFilter.sha256(state)).query(Long.class).single() > 0;
    }

    public URI complete(String state, String authorizationCode, String oauthError) {
        PendingState pending = jdbcClient.sql("""
                UPDATE auth_oauth_states SET oauth_completed_at = now()
                WHERE state_hash = :stateHash AND provider = 'GOOGLE'
                  AND oauth_completed_at IS NULL AND expires_at > now()
                RETURNING id, client_type
                """).param("stateHash", TokenAuthenticationFilter.sha256(state))
                .query((rs, rowNum) -> new PendingState(rs.getString("id"), rs.getString("client_type")))
                .optional().orElseThrow(() -> new ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "Estado de login inválido ou expirado."));

        if (oauthError != null || authorizationCode == null || authorizationCode.isBlank()) {
            return callbackUri(pending.clientType(), null, "cancelled");
        }

        try {
            GoogleIdentity identity = fetchIdentity(authorizationCode);
            if (!identity.emailVerified()) {
                throw new IllegalStateException("A conta Google não possui e-mail verificado.");
            }
            String userId = authService.loginWithGoogle(identity.subject(), identity.email(), identity.name(),
                    identity.picture());
            String exchangeCode = randomValue();
            jdbcClient.sql("""
                    UPDATE auth_oauth_states SET user_id = :userId, exchange_code_hash = :codeHash,
                        exchange_code_expires_at = :codeExpiresAt
                    WHERE id = :id
                    """).param("userId", userId).param("codeHash", TokenAuthenticationFilter.sha256(exchangeCode))
                    .param("codeExpiresAt", java.sql.Timestamp.from(Instant.now().plusSeconds(120)))
                    .param("id", pending.id()).update();
            return callbackUri(pending.clientType(), exchangeCode, null);
        } catch (RuntimeException exception) {
            return callbackUri(pending.clientType(), null, "failed");
        }
    }

    @Transactional
    public AuthService.AuthResponse exchange(String exchangeCode) {
        String userId = jdbcClient.sql("""
                SELECT user_id FROM auth_oauth_states
                WHERE exchange_code_hash = :codeHash AND exchanged_at IS NULL
                  AND exchange_code_expires_at > now() AND user_id IS NOT NULL
                FOR UPDATE
                """).param("codeHash", TokenAuthenticationFilter.sha256(exchangeCode)).query(String.class)
                .optional().orElseThrow(() -> new ResponseStatusException(
                        org.springframework.http.HttpStatus.UNAUTHORIZED, "Código de login inválido ou expirado."));
        jdbcClient.sql("""
                UPDATE auth_oauth_states SET exchanged_at = now()
                WHERE exchange_code_hash = :codeHash AND exchanged_at IS NULL
                """).param("codeHash", TokenAuthenticationFilter.sha256(exchangeCode)).update();
        return authService.authResponseForUser(userId);
    }

    private GoogleIdentity fetchIdentity(String authorizationCode) {
        String tokenResponse = RestClient.create().post().uri("https://oauth2.googleapis.com/token")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body("client_id=" + encode(clientId) + "&client_secret=" + encode(clientSecret)
                        + "&code=" + encode(authorizationCode) + "&redirect_uri=" + encode(redirectUri)
                        + "&grant_type=authorization_code")
                .retrieve().body(String.class);
        try {
            JsonNode token = objectMapper.readTree(tokenResponse);
            String accessToken = token.path("access_token").asText();
            if (accessToken.isBlank()) throw new IllegalStateException("Token Google ausente.");
            String profileResponse = RestClient.create().get()
                    .uri("https://openidconnect.googleapis.com/v1/userinfo")
                    .headers(headers -> headers.setBearerAuth(accessToken)).retrieve().body(String.class);
            JsonNode profile = objectMapper.readTree(profileResponse);
            String subject = profile.path("sub").asText();
            String email = profile.path("email").asText();
            if (subject.isBlank() || email.isBlank()) throw new IllegalStateException("Identidade Google incompleta.");
            return new GoogleIdentity(subject, email, profile.path("name").asText(email),
                    profile.path("picture").asText(null), profile.path("email_verified").asBoolean(false));
        } catch (Exception exception) {
            throw new IllegalStateException("Não foi possível validar a identidade Google.", exception);
        }
    }

    private URI callbackUri(String clientType, String exchangeCode, String error) {
        String base = "DESKTOP".equals(clientType) ? "timebridge://auth/callback" : frontendUrl;
        String separator = base.contains("?") ? "&" : "?";
        return URI.create(base + separator + (exchangeCode == null ? "authError=" + encode(error)
                : "authCode=" + encode(exchangeCode)));
    }

    private String randomValue() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    public record StartResponse(String authorizationUrl, boolean configurationRequired, String message) {}
    private record PendingState(String id, String clientType) {}
    private record GoogleIdentity(String subject, String email, String name, String picture, boolean emailVerified) {}
}
