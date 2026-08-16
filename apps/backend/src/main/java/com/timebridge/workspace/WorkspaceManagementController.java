package com.timebridge.workspace;

import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/workspace")
public class WorkspaceManagementController {
    private static final String APPLICATION_ID = "TimeBridge";
    private final JdbcClient jdbc;
    private final AuthService auth;

    public WorkspaceManagementController(JdbcClient jdbc, AuthService auth) {
        this.jdbc = jdbc;
        this.auth = auth;
    }

    @GetMapping("/tags")
    public List<LabelItem> tags(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        return jdbc.sql("""
                SELECT id, name, description, color, status, created_at, updated_at
                FROM tags WHERE workspace_id = :workspaceId AND deleted_at IS NULL ORDER BY lower(name)
                """).param("workspaceId", workspace.id()).query((rs, row) -> new LabelItem(
                        rs.getString("id"), rs.getString("name"), rs.getString("description"),
                        rs.getString("color"), rs.getString("status"),
                        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant())).list();
    }

    @PostMapping("/tags")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public LabelItem createTag(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @Valid @RequestBody LabelInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        String id = UUID.randomUUID().toString();
        jdbc.sql("""
                INSERT INTO tags (id, tenant, tenant_owner, account_id, workspace_id, name, description, color, status, created_by)
                VALUES (:id, :tenant, :owner, :accountId, :workspaceId, :name, :description, :color, :status, :userId)
                """).param("id", id).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID)
                .param("accountId", workspace.accountId()).param("workspaceId", workspace.id())
                .param("name", input.name().trim()).param("description", input.description())
                .param("color", normalizedColor(input.color())).param("status", normalizedStatus(input.status()))
                .param("userId", user.id()).update();
        return findTag(workspace.id(), id);
    }

    @PutMapping("/tags/{id}")
    public LabelItem updateTag(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id,
            @Valid @RequestBody LabelInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        int changed = jdbc.sql("""
                UPDATE tags SET name = :name, description = :description, color = :color, status = :status,
                    updated_by = :userId, updated_at = now()
                WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL
                """).param("name", input.name().trim()).param("description", input.description())
                .param("color", normalizedColor(input.color())).param("status", normalizedStatus(input.status()))
                .param("userId", user.id()).param("id", id).param("workspaceId", workspace.id()).update();
        requireChanged(changed, "Tag não encontrada.");
        return findTag(workspace.id(), id);
    }

    @DeleteMapping("/tags/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTag(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireChanged(jdbc.sql("UPDATE tags SET deleted_at = now(), updated_by = :userId, updated_at = now() WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL")
                .param("userId", user.id()).param("id", id).param("workspaceId", workspace.id()).update(), "Tag não encontrada.");
    }

    @GetMapping("/categories")
    public List<LabelItem> categories(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        return jdbc.sql("""
                SELECT id, name, description, color, status, created_at, updated_at
                FROM categories WHERE workspace_id = :workspaceId AND deleted_at IS NULL ORDER BY lower(name)
                """).param("workspaceId", workspace.id()).query((rs, row) -> new LabelItem(
                        rs.getString("id"), rs.getString("name"), rs.getString("description"),
                        rs.getString("color"), rs.getString("status"),
                        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant())).list();
    }

    @PostMapping("/categories")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public LabelItem createCategory(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @Valid @RequestBody LabelInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        String id = UUID.randomUUID().toString();
        jdbc.sql("""
                INSERT INTO categories (id, tenant, tenant_owner, account_id, workspace_id, name, description, color, status, created_by)
                VALUES (:id, :tenant, :owner, :accountId, :workspaceId, :name, :description, :color, :status, :userId)
                """).param("id", id).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID)
                .param("accountId", workspace.accountId()).param("workspaceId", workspace.id())
                .param("name", input.name().trim()).param("description", input.description())
                .param("color", normalizedColor(input.color())).param("status", normalizedStatus(input.status()))
                .param("userId", user.id()).update();
        return findCategory(workspace.id(), id);
    }

    @PutMapping("/categories/{id}")
    public LabelItem updateCategory(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id,
            @Valid @RequestBody LabelInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        int changed = jdbc.sql("""
                UPDATE categories SET name = :name, description = :description, color = :color, status = :status,
                    updated_by = :userId, updated_at = now()
                WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL
                """).param("name", input.name().trim()).param("description", input.description())
                .param("color", normalizedColor(input.color())).param("status", normalizedStatus(input.status()))
                .param("userId", user.id()).param("id", id).param("workspaceId", workspace.id()).update();
        requireChanged(changed, "Categoria não encontrada.");
        return findCategory(workspace.id(), id);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireChanged(jdbc.sql("UPDATE categories SET deleted_at = now(), updated_by = :userId, updated_at = now() WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL")
                .param("userId", user.id()).param("id", id).param("workspaceId", workspace.id()).update(), "Categoria não encontrada.");
    }

    @GetMapping("/members")
    public MembersResponse members(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        List<MemberItem> members = jdbc.sql("""
                SELECT wu.id, u.id user_id, u.name, u.email, u.avatar_url, wu.role, wu.status, wu.created_at
                FROM workspace_users wu JOIN users u ON u.id = wu.user_id
                WHERE wu.workspace_id = :workspaceId ORDER BY CASE wu.role WHEN 'OWNER' THEN 0 ELSE 1 END, lower(u.name)
                """).param("workspaceId", workspace.id()).query((rs, row) -> new MemberItem(
                        rs.getString("id"), rs.getString("user_id"), rs.getString("name"), rs.getString("email"),
                        rs.getString("avatar_url"), rs.getString("role"), rs.getString("status"), rs.getTimestamp("created_at").toInstant())).list();
        List<InvitationItem> invitations = jdbc.sql("""
                SELECT id, email, role, status, expires_at, created_at FROM workspace_invitations
                WHERE workspace_id = :workspaceId AND status <> 'ACCEPTED' ORDER BY created_at DESC
                """).param("workspaceId", workspace.id()).query((rs, row) -> new InvitationItem(
                        rs.getString("id"), rs.getString("email"), rs.getString("role"), rs.getString("status"),
                        rs.getTimestamp("expires_at").toInstant(), rs.getTimestamp("created_at").toInstant())).list();
        return new MembersResponse(members, invitations);
    }

    @PostMapping("/invitations")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public InvitationItem invite(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @Valid @RequestBody InvitationInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireManager(workspace.id(), user.id());
        String id = UUID.randomUUID().toString();
        Instant expiresAt = Instant.now().plus(7, ChronoUnit.DAYS);
        String hash = hash(UUID.randomUUID().toString());
        jdbc.sql("""
                INSERT INTO workspace_invitations (id, tenant, tenant_owner, workspace_id, email, role, token_hash, invited_by_user_id, expires_at)
                VALUES (:id, :tenant, :owner, :workspaceId, :email, :role, :hash, :userId, :expiresAt)
                """).param("id", id).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID)
                .param("workspaceId", workspace.id()).param("email", input.email().trim().toLowerCase())
                .param("role", normalizedRole(input.role())).param("hash", hash).param("userId", user.id())
                .param("expiresAt", java.sql.Timestamp.from(expiresAt)).update();
        return findInvitation(workspace.id(), id);
    }

    @PutMapping("/invitations/{id}/resend")
    public InvitationItem resend(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireManager(workspace.id(), user.id());
        int changed = jdbc.sql("""
                UPDATE workspace_invitations SET status = 'PENDING', expires_at = :expiresAt,
                    token_hash = :hash, updated_at = now()
                WHERE id = :id AND workspace_id = :workspaceId AND status <> 'ACCEPTED'
                """).param("expiresAt", java.sql.Timestamp.from(Instant.now().plus(7, ChronoUnit.DAYS)))
                .param("hash", hash(UUID.randomUUID().toString())).param("id", id).param("workspaceId", workspace.id()).update();
        requireChanged(changed, "Convite não encontrado.");
        return findInvitation(workspace.id(), id);
    }

    @DeleteMapping("/invitations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelInvitation(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireManager(workspace.id(), user.id());
        requireChanged(jdbc.sql("UPDATE workspace_invitations SET status = 'CANCELLED', updated_at = now() WHERE id = :id AND workspace_id = :workspaceId AND status = 'PENDING'")
                .param("id", id).param("workspaceId", workspace.id()).update(), "Convite pendente não encontrado.");
    }

    @PutMapping("/members/{memberId}")
    public MemberItem updateMember(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String memberId,
            @Valid @RequestBody MemberInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireManager(workspace.id(), user.id());
        int changed = jdbc.sql("""
                UPDATE workspace_users SET role = :role, status = :status, updated_at = now()
                WHERE id = :id AND workspace_id = :workspaceId AND role <> 'OWNER'
                """).param("role", normalizedRole(input.role())).param("status", normalizedStatus(input.status()))
                .param("id", memberId).param("workspaceId", workspace.id()).update();
        requireChanged(changed, "Membro não encontrado ou proprietário protegido.");
        return findMember(workspace.id(), memberId);
    }

    @DeleteMapping("/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String memberId) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireManager(workspace.id(), user.id());
        requireChanged(jdbc.sql("DELETE FROM workspace_users WHERE id = :id AND workspace_id = :workspaceId AND role <> 'OWNER'")
                .param("id", memberId).param("workspaceId", workspace.id()).update(), "Membro não encontrado ou proprietário protegido.");
    }

    private LabelItem findTag(String workspaceId, String id) { return findLabel("tags", workspaceId, id); }
    private LabelItem findCategory(String workspaceId, String id) { return findLabel("categories", workspaceId, id); }
    private LabelItem findLabel(String table, String workspaceId, String id) {
        return jdbc.sql("SELECT id, name, description, color, status, created_at, updated_at FROM " + table + " WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL")
                .param("id", id).param("workspaceId", workspaceId).query((rs, row) -> new LabelItem(
                        rs.getString("id"), rs.getString("name"), rs.getString("description"), rs.getString("color"),
                        rs.getString("status"), rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant()))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    private MemberItem findMember(String workspaceId, String id) {
        return jdbc.sql("SELECT wu.id, u.id user_id, u.name, u.email, u.avatar_url, wu.role, wu.status, wu.created_at FROM workspace_users wu JOIN users u ON u.id = wu.user_id WHERE wu.id = :id AND wu.workspace_id = :workspaceId")
                .param("id", id).param("workspaceId", workspaceId).query((rs, row) -> new MemberItem(
                        rs.getString("id"), rs.getString("user_id"), rs.getString("name"), rs.getString("email"),
                        rs.getString("avatar_url"), rs.getString("role"), rs.getString("status"), rs.getTimestamp("created_at").toInstant())).single();
    }
    private InvitationItem findInvitation(String workspaceId, String id) {
        return jdbc.sql("SELECT id, email, role, status, expires_at, created_at FROM workspace_invitations WHERE id = :id AND workspace_id = :workspaceId")
                .param("id", id).param("workspaceId", workspaceId).query((rs, row) -> new InvitationItem(
                        rs.getString("id"), rs.getString("email"), rs.getString("role"), rs.getString("status"),
                        rs.getTimestamp("expires_at").toInstant(), rs.getTimestamp("created_at").toInstant())).single();
    }
    private void requireManager(String workspaceId, String userId) {
        long count = jdbc.sql("SELECT count(*) FROM workspace_users WHERE workspace_id = :workspaceId AND user_id = :userId AND role IN ('OWNER', 'ADMIN') AND status = 'ACTIVE'")
                .param("workspaceId", workspaceId).param("userId", userId).query(Long.class).single();
        if (count == 0) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas owners e admins podem gerenciar membros.");
    }
    private static void requireChanged(int changed, String message) {
        if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
    private static String normalizedStatus(String status) {
        return status == null || status.isBlank() ? "ACTIVE" : status.trim().toUpperCase();
    }
    private static String normalizedRole(String role) {
        String value = role == null ? "MEMBER" : role.trim().toUpperCase();
        if (!List.of("ADMIN", "MEMBER", "VIEWER").contains(value))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Permissão inválida.");
        return value;
    }
    private static String normalizedColor(String color) { return color == null || color.isBlank() ? "#8B5CF6" : color; }
    private static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception exception) { throw new IllegalStateException(exception); }
    }

    public record LabelItem(String id, String name, String description, String color, String status, Instant createdAt, Instant updatedAt) {}
    public record LabelInput(@NotBlank @Size(max = 120) String name, @Size(max = 1000) String description,
            @Pattern(regexp = "^#[0-9A-Fa-f]{6}$") String color, String status) {}
    public record MemberItem(String id, String userId, String name, String email, String avatarUrl, String role, String status, Instant createdAt) {}
    public record InvitationItem(String id, String email, String role, String status, Instant expiresAt, Instant createdAt) {}
    public record MembersResponse(List<MemberItem> members, List<InvitationItem> invitations) {}
    public record InvitationInput(@NotBlank @Email String email, String role) {}
    public record MemberInput(String role, String status) {}
}
