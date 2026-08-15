package com.timebridge.dashboard;

import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final JdbcClient jdbcClient;
    private final AuthService authService;
    public DashboardController(JdbcClient jdbcClient, AuthService authService) { this.jdbcClient = jdbcClient; this.authService = authService; }

    @GetMapping("/overview")
    public DashboardOverview overview(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        ZoneId zone = ZoneId.of("America/Sao_Paulo");
        Instant dayStart = LocalDate.now(zone).atStartOfDay(zone).toInstant();
        Instant dayEnd = LocalDate.now(zone).plusDays(1).atStartOfDay(zone).toInstant();
        Long planned = scalar("SELECT count(*) FROM scheduled_work WHERE workspace_id = :workspaceId AND planned_start_at >= :start AND planned_start_at < :end", workspace.id(), dayStart, dayEnd);
        Long completed = scalar("SELECT count(*) FROM scheduled_work WHERE workspace_id = :workspaceId AND status = 'FINISHED' AND planned_start_at >= :start AND planned_start_at < :end", workspace.id(), dayStart, dayEnd);
        Long tracked = scalar("SELECT coalesce(sum(duration_seconds), 0) FROM time_entries WHERE workspace_id = :workspaceId AND user_id = :userId AND started_at >= :start AND started_at < :end", workspace.id(), dayStart, dayEnd, user.id());
        Long connections = scalar("SELECT count(*) FROM workspace_integrations WHERE workspace_id = :workspaceId AND status = 'CONNECTED'", workspace.id());
        return new DashboardOverview(workspace.id(), workspace.name(), planned, completed, tracked, connections, Math.max(planned - completed, 0));
    }

    private Long scalar(String sql, String workspaceId, Instant start, Instant end) {
        return jdbcClient.sql(sql).param("workspaceId", workspaceId).param("start", java.sql.Timestamp.from(start)).param("end", java.sql.Timestamp.from(end)).query(Long.class).single();
    }
    private Long scalar(String sql, String workspaceId, Instant start, Instant end, String userId) {
        return jdbcClient.sql(sql).param("workspaceId", workspaceId).param("start", java.sql.Timestamp.from(start)).param("end", java.sql.Timestamp.from(end)).param("userId", userId).query(Long.class).single();
    }
    private Long scalar(String sql, String workspaceId) { return jdbcClient.sql(sql).param("workspaceId", workspaceId).query(Long.class).single(); }
    public record DashboardOverview(String workspaceId, String workspaceName, long plannedToday, long completedToday, long trackedSecondsToday, long connectedIntegrations, long remainingToday) {}
}
