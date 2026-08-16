package com.timebridge.dashboard;

import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import java.time.Instant;
import java.time.Duration;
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
    public DashboardOverview overview(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        Instant periodStart = from == null ? Instant.now().truncatedTo(java.time.temporal.ChronoUnit.DAYS) : from;
        Instant periodEnd = to == null ? periodStart.plus(Duration.ofDays(1)) : to;
        if (!periodEnd.isAfter(periodStart) || Duration.between(periodStart, periodEnd).toDays() > 370)
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Período inválido.");
        Long planned = scalar("SELECT coalesce(sum(extract(epoch FROM planned_end_at - planned_start_at) / 60), 0)::bigint FROM scheduled_work WHERE workspace_id = :workspaceId AND deleted_at IS NULL AND status <> 'CANCELLED' AND planned_start_at < :end AND planned_end_at > :start", workspace.id(), periodStart, periodEnd);
        Long finished = scalar("SELECT count(*) FROM scheduled_work WHERE workspace_id = :workspaceId AND deleted_at IS NULL AND status = 'FINISHED' AND planned_start_at < :end AND planned_end_at > :start", workspace.id(), periodStart, periodEnd);
        Long eventCount = scalar("SELECT count(*) FROM scheduled_work WHERE workspace_id = :workspaceId AND deleted_at IS NULL AND status <> 'CANCELLED' AND planned_start_at < :end AND planned_end_at > :start", workspace.id(), periodStart, periodEnd);
        Long tracked = scalar("SELECT coalesce(sum(duration_seconds), 0) FROM time_entries WHERE workspace_id = :workspaceId AND user_id = :userId AND started_at < :end AND ended_at > :start", workspace.id(), periodStart, periodEnd, user.id());
        Integer dailyWorkMinutes = jdbcClient.sql("SELECT daily_work_minutes FROM users WHERE id = :userId")
                .param("userId", user.id()).query(Integer.class).single();
        long days = Math.max(1, (long) Math.ceil(Duration.between(periodStart, periodEnd).toMinutes() / 1440d));
        long expected = dailyWorkMinutes * days;
        Long pendingEntries = scalar("""
                SELECT count(*) FROM scheduled_work sw
                WHERE sw.workspace_id = :workspaceId AND sw.deleted_at IS NULL AND sw.status <> 'CANCELLED'
                  AND sw.planned_start_at < :end AND sw.planned_end_at > :start
                  AND NOT EXISTS (SELECT 1 FROM time_entries te WHERE te.scheduled_work_id = sw.id)
                """, workspace.id(), periodStart, periodEnd);
        Long connections = scalar("SELECT count(*) FROM workspace_integrations WHERE workspace_id = :workspaceId AND status = 'CONNECTED'", workspace.id());
        return new DashboardOverview(workspace.id(), workspace.name(), periodStart, periodEnd, planned,
                tracked / 60, expected, pendingEntries, finished, eventCount, connections);
    }

    private Long scalar(String sql, String workspaceId, Instant start, Instant end) {
        return jdbcClient.sql(sql).param("workspaceId", workspaceId).param("start", java.sql.Timestamp.from(start)).param("end", java.sql.Timestamp.from(end)).query(Long.class).single();
    }
    private Long scalar(String sql, String workspaceId, Instant start, Instant end, String userId) {
        return jdbcClient.sql(sql).param("workspaceId", workspaceId).param("start", java.sql.Timestamp.from(start)).param("end", java.sql.Timestamp.from(end)).param("userId", userId).query(Long.class).single();
    }
    private Long scalar(String sql, String workspaceId) { return jdbcClient.sql(sql).param("workspaceId", workspaceId).query(Long.class).single(); }
    public record DashboardOverview(String workspaceId, String workspaceName, Instant from, Instant to,
            long plannedMinutes, long trackedMinutes, long expectedMinutes, long pendingEntries,
            long completedEvents, long eventCount, long connectedIntegrations) {}
}
