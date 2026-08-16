package com.timebridge.integration;

import com.timebridge.auth.AuthService;
import com.timebridge.auth.GoogleLoginService;
import com.timebridge.security.AuthenticatedUser;
import com.timebridge.security.TokenAuthenticationFilter;
import java.net.URLEncoder;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@RestController
@RequestMapping("/api/integrations")
public class IntegrationController {
    private final JdbcClient jdbcClient;
    private final AuthService authService;
    private final String googleClientId, googleClientSecret, googleRedirectUri, clickupClientId, clickupClientSecret, clickupRedirectUri;
    private final TokenEncryptionService tokenEncryptionService;
    private final GoogleCalendarSyncService googleCalendarSyncService;
    private final ClickUpSyncService clickUpSyncService;
    private final ObjectMapper objectMapper;
    private final GoogleLoginService googleLoginService;
    private final SecureRandom secureRandom = new SecureRandom();
    public IntegrationController(JdbcClient jdbcClient, AuthService authService,
            @Value("${timebridge.oauth.google.client-id:}") String googleClientId,
            @Value("${timebridge.oauth.google.client-secret:}") String googleClientSecret,
            @Value("${timebridge.oauth.google.redirect-uri:}") String googleRedirectUri,
            @Value("${timebridge.oauth.clickup.client-id:}") String clickupClientId,
            @Value("${timebridge.oauth.clickup.client-secret:}") String clickupClientSecret,
            @Value("${timebridge.oauth.clickup.redirect-uri:}") String clickupRedirectUri,
            TokenEncryptionService tokenEncryptionService,
            GoogleCalendarSyncService googleCalendarSyncService, ClickUpSyncService clickUpSyncService,
            GoogleLoginService googleLoginService) {
        this.jdbcClient = jdbcClient; this.authService = authService; this.googleClientId = googleClientId; this.googleClientSecret = googleClientSecret; this.googleRedirectUri = googleRedirectUri; this.clickupClientId = clickupClientId; this.clickupClientSecret = clickupClientSecret; this.clickupRedirectUri = clickupRedirectUri;
        this.tokenEncryptionService = tokenEncryptionService; this.objectMapper = new ObjectMapper();
        this.googleCalendarSyncService = googleCalendarSyncService;
        this.clickUpSyncService = clickUpSyncService;
        this.googleLoginService = googleLoginService;
    }
    @PostMapping("/google/sync")
    public GoogleCalendarSyncService.SyncResult syncGoogle(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId, @RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        Instant rangeStart = from == null ? Instant.now().minus(java.time.Duration.ofDays(30)) : from;
        Instant rangeEnd = to == null ? Instant.now().plus(java.time.Duration.ofDays(180)) : to;
        return googleCalendarSyncService.syncForUser(workspace, user.id(), rangeStart, rangeEnd);
    }
    @PostMapping("/clickup/sync")
    public ClickUpSyncService.SyncResult syncClickUp(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId) {
        return clickUpSyncService.syncForUser(authService.workspaceFor(user.id(), workspaceId));
    }
    @GetMapping
    public List<IntegrationStatus> list(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        List<IntegrationStatus> persisted = jdbcClient.sql("""
                SELECT provider, status, external_account_name, connected_by_user_id, updated_at, disconnected_at
                FROM workspace_integrations WHERE workspace_id = :workspaceId ORDER BY provider
                """).param("workspaceId", workspace.id()).query((rs, rowNum) -> new IntegrationStatus(rs.getString("provider"), rs.getString("status"), rs.getString("external_account_name"), rs.getString("connected_by_user_id"), rs.getTimestamp("updated_at").toInstant(), rs.getTimestamp("disconnected_at") == null ? null : rs.getTimestamp("disconnected_at").toInstant())).list();
        return java.util.stream.Stream.of(Provider.GOOGLE, Provider.CLICKUP)
                .map(provider -> persisted.stream().filter(item -> item.provider().equals(provider.name())).findFirst()
                        .orElseGet(() -> new IntegrationStatus(provider.name(), "DISCONNECTED", null, null, null, null)))
                .toList();
    }
    @PostMapping("/{provider}/connect")
    public ConnectResponse connect(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable String provider, @RequestParam(required = false) String workspaceId) {
        Provider selected = Provider.from(provider);
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        String clientId = selected == Provider.GOOGLE ? googleClientId : clickupClientId;
        String clientSecret = selected == Provider.GOOGLE ? googleClientSecret : clickupClientSecret;
        String redirectUri = selected == Provider.GOOGLE ? googleRedirectUri : clickupRedirectUri;
        if (clientId.isBlank() || clientSecret.isBlank() || redirectUri.isBlank() || !tokenEncryptionService.isConfigured()) return new ConnectResponse(selected.name(), "PENDING_CONFIGURATION", null, true, "Configure as variáveis OAuth e a chave de criptografia pendentes no .env antes de conectar.");
        byte[] bytes = new byte[32]; secureRandom.nextBytes(bytes); String state = HexFormat.of().formatHex(bytes);
        jdbcClient.sql("INSERT INTO oauth_states (state_hash, provider, user_id, workspace_id, expires_at) VALUES (:hash, :provider, :userId, :workspaceId, :expiresAt)")
                .param("hash", TokenAuthenticationFilter.sha256(state)).param("provider", selected.name()).param("userId", user.id()).param("workspaceId", workspace.id()).param("expiresAt", java.sql.Timestamp.from(Instant.now().plusSeconds(600))).update();
        return new ConnectResponse(selected.name(), "PENDING_AUTHORIZATION", authorizationUrl(selected, clientId, redirectUri, state), false, "Autorize o TimeBridge no provedor para concluir a integração.");
    }
    @GetMapping("/{provider}/callback")
    @Transactional
    public ResponseEntity<Void> callback(@PathVariable String provider, @RequestParam String state, @RequestParam(required = false) String code, @RequestParam(required = false) String error) {
        Provider selected = Provider.from(provider);
        if (selected == Provider.GOOGLE && googleLoginService.isPendingState(state)) {
            return ResponseEntity.status(HttpStatus.FOUND)
                    .location(googleLoginService.complete(state, code, error)).build();
        }
        OAuthState oauthState = jdbcClient.sql("""
                SELECT os.user_id, os.workspace_id, w.account_id FROM oauth_states os
                JOIN workspaces w ON w.id = os.workspace_id
                WHERE os.state_hash = :hash AND os.provider = :provider AND os.consumed_at IS NULL AND os.expires_at > now()
                """).param("hash", TokenAuthenticationFilter.sha256(state)).param("provider", selected.name())
                .query((rs, rowNum) -> new OAuthState(rs.getString("user_id"), rs.getString("workspace_id"), rs.getString("account_id"))).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "OAuth state inválido ou expirado."));
        jdbcClient.sql("UPDATE oauth_states SET consumed_at = now() WHERE state_hash = :hash")
                .param("hash", TokenAuthenticationFilter.sha256(state)).update();
        String status = "CANCELLED";
        if (error == null && code != null && !code.isBlank()) {
            try {
                TokenResponse token = exchange(selected, code);
                persistIntegration(selected, oauthState, token);
                status = "CONNECTED";
            } catch (RuntimeException exception) { status = "ERROR"; }
        }
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create("timebridge://oauth/callback?provider=" + selected.name().toLowerCase(java.util.Locale.ROOT) + "&status=" + status)).build();
    }
    @DeleteMapping("/{provider}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void disconnect(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable String provider, @RequestParam(required = false) String workspaceId) {
        Provider selected = Provider.from(provider); AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        jdbcClient.sql("UPDATE workspace_integrations SET status = 'DISCONNECTED', disconnected_at = now(), updated_at = now() WHERE workspace_id = :workspaceId AND provider = :provider AND status <> 'DISCONNECTED'")
                .param("workspaceId", workspace.id()).param("provider", selected.name()).update();
    }
    private String authorizationUrl(Provider provider, String clientId, String redirectUri, String state) {
        String encodedRedirect = URLEncoder.encode(redirectUri, StandardCharsets.UTF_8); String encodedState = URLEncoder.encode(state, StandardCharsets.UTF_8);
        if (provider == Provider.GOOGLE) return "https://accounts.google.com/o/oauth2/v2/auth?client_id=" + URLEncoder.encode(clientId, StandardCharsets.UTF_8) + "&redirect_uri=" + encodedRedirect + "&response_type=code&access_type=offline&prompt=consent&scope=" + URLEncoder.encode("openid email https://www.googleapis.com/auth/calendar", StandardCharsets.UTF_8) + "&state=" + encodedState;
        return "https://app.clickup.com/api?client_id=" + URLEncoder.encode(clientId, StandardCharsets.UTF_8) + "&redirect_uri=" + encodedRedirect + "&state=" + encodedState;
    }
    private TokenResponse exchange(Provider provider, String code) {
        String clientId = provider == Provider.GOOGLE ? googleClientId : clickupClientId;
        String clientSecret = provider == Provider.GOOGLE ? googleClientSecret : clickupClientSecret;
        String redirectUri = provider == Provider.GOOGLE ? googleRedirectUri : clickupRedirectUri;
        String url = provider == Provider.GOOGLE ? "https://oauth2.googleapis.com/token" : "https://api.clickup.com/api/v2/oauth/token";
        String response = RestClient.create().post().uri(url).contentType(org.springframework.http.MediaType.APPLICATION_FORM_URLENCODED)
                .body("client_id=" + URLEncoder.encode(clientId, StandardCharsets.UTF_8) + "&client_secret=" + URLEncoder.encode(clientSecret, StandardCharsets.UTF_8) + "&code=" + URLEncoder.encode(code, StandardCharsets.UTF_8) + "&redirect_uri=" + URLEncoder.encode(redirectUri, StandardCharsets.UTF_8) + "&grant_type=authorization_code")
                .retrieve().body(String.class);
        try {
            JsonNode body = objectMapper.readTree(response);
            String accessToken = body.path("access_token").asText();
            if (accessToken.isBlank()) throw new IllegalStateException("O provedor não retornou um access token.");
            String refreshToken = body.path("refresh_token").asText(null);
            long expiresIn = body.path("expires_in").asLong(0);
            return new TokenResponse(accessToken, refreshToken, expiresIn == 0 ? null : Instant.now().plusSeconds(expiresIn));
        } catch (Exception exception) { throw new IllegalStateException("Não foi possível interpretar a resposta OAuth.", exception); }
    }
    private void persistIntegration(Provider provider, OAuthState state, TokenResponse token) {
        String existingId = jdbcClient.sql("SELECT id FROM workspace_integrations WHERE workspace_id = :workspaceId AND provider = :provider ORDER BY created_at DESC LIMIT 1")
                .param("workspaceId", state.workspaceId()).param("provider", provider.name()).query(String.class).optional().orElse(null);
        if (existingId == null) {
            jdbcClient.sql("""
                    INSERT INTO workspace_integrations (tenant, tenant_owner, workspace_id, provider, access_token_encrypted, refresh_token_encrypted, token_expires_at, connected_by_user_id, status)
                    VALUES (:tenant, 'TimeBridge', :workspaceId, :provider, :accessToken, :refreshToken, :expiresAt, :userId, 'CONNECTED')
                    """).param("tenant", state.accountId()).param("workspaceId", state.workspaceId()).param("provider", provider.name())
                    .param("accessToken", tokenEncryptionService.encrypt(token.accessToken())).param("refreshToken", token.refreshToken() == null ? null : tokenEncryptionService.encrypt(token.refreshToken())).param("expiresAt", token.expiresAt() == null ? null : java.sql.Timestamp.from(token.expiresAt())).param("userId", state.userId()).update();
            return;
        }
        jdbcClient.sql("""
                UPDATE workspace_integrations SET access_token_encrypted = :accessToken,
                refresh_token_encrypted = COALESCE(:refreshToken, refresh_token_encrypted),
                token_expires_at = :expiresAt, connected_by_user_id = :userId, status = 'CONNECTED', disconnected_at = NULL, updated_at = now()
                WHERE id = :id
                """).param("id", existingId).param("accessToken", tokenEncryptionService.encrypt(token.accessToken()))
                .param("refreshToken", token.refreshToken() == null ? null : tokenEncryptionService.encrypt(token.refreshToken())).param("expiresAt", token.expiresAt() == null ? null : java.sql.Timestamp.from(token.expiresAt())).param("userId", state.userId()).update();
    }
    enum Provider { GOOGLE, CLICKUP; static Provider from(String value) { try { return valueOf(value.toUpperCase(java.util.Locale.ROOT)); } catch (IllegalArgumentException ex) { throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Integração não suportada."); } } }
    public record IntegrationStatus(String provider, String status, String accountName, String connectedByUserId, Instant updatedAt, Instant disconnectedAt) {}
    public record ConnectResponse(String provider, String status, String authorizationUrl, boolean configurationRequired, String message) {}
    private record OAuthState(String userId, String workspaceId, String accountId) {}
    private record TokenResponse(String accessToken, String refreshToken, Instant expiresAt) {}
}
