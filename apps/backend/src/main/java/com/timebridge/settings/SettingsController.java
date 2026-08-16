package com.timebridge.settings;

import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final JdbcClient jdbc;
    private final AuthService auth;
    public SettingsController(JdbcClient jdbc, AuthService auth) { this.jdbc = jdbc; this.auth = auth; }

    @GetMapping
    public UserSettings get(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId) {
        auth.workspaceFor(user.id(), workspaceId);
        return find(user.id());
    }

    @PutMapping
    public UserSettings update(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @Valid @RequestBody SettingsInput input) {
        auth.workspaceFor(user.id(), workspaceId);
        String theme = input.theme() == null ? "SYSTEM" : input.theme().toUpperCase();
        if (!java.util.List.of("LIGHT", "DARK", "SYSTEM").contains(theme))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Tema inválido.");
        jdbc.sql("""
                UPDATE users SET name = :name, avatar_url = :avatarUrl, timezone = :timezone,
                    daily_work_minutes = :dailyWorkMinutes, notifications_enabled = :notificationsEnabled,
                    theme = :theme, updated_at = now() WHERE id = :userId
                """).param("name", input.name().trim()).param("avatarUrl", input.avatarUrl())
                .param("timezone", input.timezone() == null || input.timezone().isBlank() ? "America/Sao_Paulo" : input.timezone())
                .param("dailyWorkMinutes", input.dailyWorkMinutes()).param("notificationsEnabled", input.notificationsEnabled())
                .param("theme", theme).param("userId", user.id()).update();
        return find(user.id());
    }

    private UserSettings find(String userId) {
        return jdbc.sql("SELECT id, name, email, avatar_url, timezone, daily_work_minutes, notifications_enabled, theme FROM users WHERE id = :userId")
                .param("userId", userId).query((rs, row) -> new UserSettings(rs.getString("id"), rs.getString("name"),
                        rs.getString("email"), rs.getString("avatar_url"), rs.getString("timezone"),
                        rs.getInt("daily_work_minutes"), rs.getBoolean("notifications_enabled"), rs.getString("theme"))).single();
    }

    public record UserSettings(String id, String name, String email, String avatarUrl, String timezone,
            int dailyWorkMinutes, boolean notificationsEnabled, String theme) {}
    public record SettingsInput(@NotBlank @Size(max = 160) String name, String avatarUrl, String timezone,
            @Min(60) @Max(1440) int dailyWorkMinutes, boolean notificationsEnabled, String theme) {}
}
