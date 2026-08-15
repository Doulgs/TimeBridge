package com.timebridge.calendar;

import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@RestController
@RequestMapping("/api/calendar")
public class CalendarController {
    private final JdbcClient jdbcClient;
    private final AuthService authService;
    public CalendarController(JdbcClient jdbcClient, AuthService authService) { this.jdbcClient = jdbcClient; this.authService = authService; }

    @GetMapping("/events")
    public List<CalendarEvent> events(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId, @RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        Instant start = from == null ? Instant.now().minus(java.time.Duration.ofDays(7)) : from;
        Instant end = to == null ? Instant.now().plus(java.time.Duration.ofDays(30)) : to;
        return jdbcClient.sql("""
                SELECT id, title, planned_start_at, planned_end_at, status, sync_status, google_event_id
                FROM scheduled_work WHERE workspace_id = :workspaceId AND planned_start_at < :end AND planned_end_at > :start
                ORDER BY planned_start_at
                """).param("workspaceId", workspace.id()).param("start", java.sql.Timestamp.from(start)).param("end", java.sql.Timestamp.from(end))
                .query((rs, rowNum) -> new CalendarEvent(rs.getString("id"), rs.getString("title"), rs.getTimestamp("planned_start_at").toInstant(), rs.getTimestamp("planned_end_at").toInstant(), rs.getString("status"), rs.getString("sync_status"), rs.getString("google_event_id"))).list();
    }
    public record CalendarEvent(String id, String title, Instant start, Instant end, String status, String syncStatus, String googleEventId) {}
}
