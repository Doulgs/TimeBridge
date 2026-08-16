package com.timebridge.auth;

import com.timebridge.security.TokenAuthenticationFilter;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private static final String APPLICATION_ID = "TimeBridge";
    private final JdbcClient jdbcClient;
    private final PasswordEncoder passwordEncoder;
    private final Duration sessionDuration;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(
            JdbcClient jdbcClient,
            PasswordEncoder passwordEncoder,
            @Value("${timebridge.auth.session-duration:30d}") Duration sessionDuration) {
        this.jdbcClient = jdbcClient;
        this.passwordEncoder = passwordEncoder;
        this.sessionDuration = sessionDuration;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase(java.util.Locale.ROOT);
        if (jdbcClient.sql("SELECT count(*) FROM users WHERE lower(email) = :email")
                .param("email", email).query(Long.class).single() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este e-mail já está em uso.");
        }

        ProvisionedUser user = provisionUser(request.name().trim(), email,
                passwordEncoder.encode(request.password()), null, null, false,
                request.accountName(), request.workspaceName(), request.timezone());
        return issueAuthResponse(user.userId(), email, request.name().trim(), user.workspaceId(),
                user.workspaceName(), user.accountId(), user.accountName());
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public String loginWithGoogle(String subject, String emailValue, String nameValue, String avatarUrl) {
        String email = emailValue.trim().toLowerCase(java.util.Locale.ROOT);
        GoogleUserRow existing = jdbcClient.sql("""
                SELECT id, google_subject FROM users
                WHERE google_subject = :subject OR lower(email) = :email
                ORDER BY CASE WHEN google_subject = :subject THEN 0 ELSE 1 END
                LIMIT 1
                """).param("subject", subject).param("email", email)
                .query((rs, rowNum) -> new GoogleUserRow(rs.getString("id"), rs.getString("google_subject")))
                .optional().orElse(null);
        if (existing != null) {
            if (existing.googleSubject() != null && !existing.googleSubject().equals(subject)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Este e-mail já está associado a outra identidade Google.");
            }
            jdbcClient.sql("""
                    UPDATE users SET google_subject = :subject,
                        avatar_url = COALESCE(avatar_url, :avatarUrl),
                        email_verified_at = COALESCE(email_verified_at, now()),
                        status = 'ACTIVE', updated_at = now()
                    WHERE id = :id
                    """).param("subject", subject).param("avatarUrl", avatarUrl).param("id", existing.id()).update();
            return existing.id();
        }

        byte[] passwordBytes = new byte[32];
        secureRandom.nextBytes(passwordBytes);
        ProvisionedUser user = provisionUser(blankTo(nameValue, email.substring(0, email.indexOf('@'))), email,
                passwordEncoder.encode(HexFormat.of().formatHex(passwordBytes)), avatarUrl, subject, true,
                null, null, "America/Sao_Paulo");
        return user.userId();
    }

    public AuthResponse authResponseForUser(String userId) {
        UserRow user = jdbcClient.sql("SELECT id, email, name, password_hash FROM users WHERE id = :id AND status = 'ACTIVE'")
                .param("id", userId)
                .query((rs, rowNum) -> new UserRow(rs.getString("id"), rs.getString("email"),
                        rs.getString("name"), rs.getString("password_hash")))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário inválido."));
        WorkspaceRow workspace = workspaceFor(user.id(), null);
        return issueAuthResponse(user.id(), user.email(), user.name(), workspace.id(), workspace.name(),
                workspace.accountId(), workspace.accountName());
    }

    private ProvisionedUser provisionUser(String name, String email, String passwordHash, String avatarUrl,
            String googleSubject, boolean emailVerified, String requestedAccountName, String requestedWorkspaceName,
            String timezoneValue) {

        String userId = id();
        String accountId = id();
        String workspaceId = id();
        String accountName = blankTo(requestedAccountName, name + " Account");
        String workspaceName = blankTo(requestedWorkspaceName, name + " Workspace");
        String accountSlug = uniqueSlug(accountName, "accounts", "tenant_owner", APPLICATION_ID);
        String workspaceSlug = uniqueSlug(workspaceName, "workspaces", "account_id", accountId);
        String timezone = blankTo(timezoneValue, "America/Sao_Paulo");

        jdbcClient.sql("""
                INSERT INTO users (id, tenant_owner, name, email, password_hash, avatar_url, google_subject,
                                   email_verified_at, status, timezone)
                VALUES (:id, :tenantOwner, :name, :email, :passwordHash, :avatarUrl, :googleSubject,
                        CASE WHEN :emailVerified THEN now() ELSE NULL END, 'ACTIVE', :timezone)
                """).param("id", userId).param("tenantOwner", APPLICATION_ID).param("name", name)
                .param("email", email).param("passwordHash", passwordHash).param("avatarUrl", avatarUrl)
                .param("googleSubject", googleSubject).param("emailVerified", emailVerified)
                .param("timezone", timezone).update();

        jdbcClient.sql("""
                INSERT INTO accounts (id, tenant, tenant_owner, name, slug)
                VALUES (:id, :tenant, :tenantOwner, :name, :slug)
                """).param("id", accountId).param("tenant", accountId).param("tenantOwner", APPLICATION_ID)
                .param("name", accountName).param("slug", accountSlug).update();

        jdbcClient.sql("""
                INSERT INTO account_users (tenant, tenant_owner, account_id, user_id, role)
                VALUES (:tenant, :tenantOwner, :accountId, :userId, 'OWNER')
                """).param("tenant", accountId).param("tenantOwner", APPLICATION_ID)
                .param("accountId", accountId).param("userId", userId).update();

        jdbcClient.sql("""
                INSERT INTO workspaces (id, tenant, tenant_owner, account_id, name, slug, timezone)
                VALUES (:id, :tenant, :tenantOwner, :accountId, :name, :slug, :timezone)
                """).param("id", workspaceId).param("tenant", accountId).param("tenantOwner", APPLICATION_ID)
                .param("accountId", accountId).param("name", workspaceName).param("slug", workspaceSlug)
                .param("timezone", timezone).update();

        jdbcClient.sql("""
                INSERT INTO workspace_users (tenant, tenant_owner, workspace_id, user_id, role, status)
                VALUES (:tenant, :tenantOwner, :workspaceId, :userId, 'OWNER', 'ACTIVE')
                """).param("tenant", accountId).param("tenantOwner", APPLICATION_ID)
                .param("workspaceId", workspaceId).param("userId", userId).update();

        String subscriptionId = id();
        String planId = jdbcClient.sql("SELECT id FROM plans WHERE code = 'FREE' AND active = true")
                .query(String.class).optional().orElseThrow(() -> new IllegalStateException("Plano FREE não foi encontrado."));
        jdbcClient.sql("""
                INSERT INTO subscriptions (id, tenant, tenant_owner, workspace_id, plan_id, status, provider)
                VALUES (:id, :tenant, :tenantOwner, :workspaceId, :planId, 'ACTIVE', 'INTERNAL')
                """).param("id", subscriptionId).param("tenant", accountId).param("tenantOwner", APPLICATION_ID)
                .param("workspaceId", workspaceId).param("planId", planId).update();
        jdbcClient.sql("""
                INSERT INTO subscription_features (tenant, tenant_owner, subscription_id, feature_id, source, boolean_value, number_value, text_value)
                SELECT :tenant, :tenantOwner, :subscriptionId, feature_id, 'PLAN', boolean_value, number_value, text_value
                FROM plan_features WHERE plan_id = :planId
                """).param("tenant", accountId).param("tenantOwner", APPLICATION_ID)
                .param("subscriptionId", subscriptionId).param("planId", planId).update();

        return new ProvisionedUser(userId, workspaceId, workspaceName, accountId, accountName);
    }

    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase(java.util.Locale.ROOT);
        UserRow user = jdbcClient.sql("SELECT id, email, name, password_hash FROM users WHERE lower(email) = :email AND status = 'ACTIVE'")
                .param("email", email).query((rs, rowNum) -> new UserRow(rs.getString("id"), rs.getString("email"), rs.getString("name"), rs.getString("password_hash")))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos."));
        if (!passwordEncoder.matches(request.password(), user.passwordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos.");
        }
        WorkspaceRow workspace = workspaceFor(user.id(), null);
        return issueAuthResponse(user.id(), user.email(), user.name(), workspace.id(), workspace.name(), workspace.accountId(), workspace.accountName());
    }

    public MeResponse me(String userId, String workspaceId) {
        UserRow user = jdbcClient.sql("SELECT id, email, name, password_hash FROM users WHERE id = :id")
                .param("id", userId).query((rs, rowNum) -> new UserRow(rs.getString("id"), rs.getString("email"), rs.getString("name"), ""))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida."));
        List<WorkspaceResponse> workspaces = jdbcClient.sql("""
                SELECT w.id, w.name, w.account_id, a.name AS account_name, wu.role
                FROM workspace_users wu JOIN workspaces w ON w.id = wu.workspace_id
                JOIN accounts a ON a.id = w.account_id
                WHERE wu.user_id = :userId AND wu.status = 'ACTIVE' ORDER BY w.created_at
                """).param("userId", userId).query((rs, rowNum) -> new WorkspaceResponse(rs.getString("id"), rs.getString("name"), rs.getString("account_id"), rs.getString("account_name"), rs.getString("role"))).list();
        if (workspaces.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nenhum workspace ativo foi encontrado.");
        WorkspaceResponse active = workspaces.stream().filter(w -> w.id().equals(workspaceId)).findFirst().orElse(workspaces.getFirst());
        return new MeResponse(new UserResponse(user.id(), user.name(), user.email()), active, workspaces);
    }

    public void logout(String token) {
        jdbcClient.sql("UPDATE auth_sessions SET revoked_at = now() WHERE token_hash = :tokenHash AND revoked_at IS NULL")
                .param("tokenHash", TokenAuthenticationFilter.sha256(token)).update();
    }

    public WorkspaceRow workspaceFor(String userId, String preferredWorkspaceId) {
        String condition = preferredWorkspaceId == null ? "" : " AND w.id = :workspaceId";
        var statement = jdbcClient.sql("""
                SELECT w.id, w.name, w.account_id, a.name AS account_name
                FROM workspace_users wu JOIN workspaces w ON w.id = wu.workspace_id
                JOIN accounts a ON a.id = w.account_id
                WHERE wu.user_id = :userId AND wu.status = 'ACTIVE'
                """ + condition + " ORDER BY w.created_at LIMIT 1").param("userId", userId);
        if (preferredWorkspaceId != null) statement.param("workspaceId", preferredWorkspaceId);
        return statement.query((rs, rowNum) -> new WorkspaceRow(rs.getString("id"), rs.getString("name"), rs.getString("account_id"), rs.getString("account_name")))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Você não possui acesso a este workspace."));
    }

    private AuthResponse issueAuthResponse(String userId, String email, String name, String workspaceId, String workspaceName, String accountId, String accountName) {
        byte[] bytes = new byte[32]; secureRandom.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        Instant expiresAt = Instant.now().plus(sessionDuration);
        jdbcClient.sql("INSERT INTO auth_sessions (user_id, token_hash, expires_at, last_used_at) VALUES (:userId, :tokenHash, :expiresAt, now())")
                .param("userId", userId).param("tokenHash", TokenAuthenticationFilter.sha256(token)).param("expiresAt", java.sql.Timestamp.from(expiresAt)).update();
        WorkspaceResponse workspace = new WorkspaceResponse(workspaceId, workspaceName, accountId, accountName, "OWNER");
        return new AuthResponse(token, expiresAt, new UserResponse(userId, name, email), workspace, List.of(workspace));
    }

    private String uniqueSlug(String value, String table, String scopeColumn, String scopeValue) {
        String base = value.toLowerCase(java.util.Locale.ROOT).trim().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        if (base.isBlank()) base = "workspace";
        String candidate = base;
        int suffix = 2;
        while (jdbcClient.sql("SELECT count(*) FROM " + table + " WHERE " + scopeColumn + " = :scope AND slug = :slug")
                .param("scope", scopeValue).param("slug", candidate).query(Long.class).single() > 0) candidate = base + "-" + suffix++;
        return candidate.substring(0, Math.min(candidate.length(), 120));
    }

    private static String blankTo(String value, String fallback) { return value == null || value.isBlank() ? fallback : value.trim(); }
    private static String id() { return UUID.randomUUID().toString(); }
    private record UserRow(String id, String email, String name, String passwordHash) {}
    private record GoogleUserRow(String id, String googleSubject) {}
    private record ProvisionedUser(String userId, String workspaceId, String workspaceName, String accountId, String accountName) {}
    public record WorkspaceRow(String id, String name, String accountId, String accountName) {}
    public record RegisterRequest(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 160) String name, @jakarta.validation.constraints.Email @jakarta.validation.constraints.NotBlank String email, @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min = 8, max = 128) String password, String accountName, String workspaceName, String timezone) {}
    public record LoginRequest(@jakarta.validation.constraints.Email @jakarta.validation.constraints.NotBlank String email, @jakarta.validation.constraints.NotBlank String password) {}
    public record UserResponse(String id, String name, String email) {}
    public record WorkspaceResponse(String id, String name, String accountId, String accountName, String role) {}
    public record AuthResponse(String accessToken, Instant expiresAt, UserResponse user, WorkspaceResponse workspace, List<WorkspaceResponse> workspaces) {}
    public record MeResponse(UserResponse user, WorkspaceResponse workspace, List<WorkspaceResponse> workspaces) {}
}
