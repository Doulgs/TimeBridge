package com.timebridge.calendar;

import com.timebridge.auth.AuthService;
import com.timebridge.automation.AutomationEngine;
import com.timebridge.integration.TaskReferenceParser;
import com.timebridge.security.AuthenticatedUser;
import java.time.Instant;
import java.util.List;
import java.util.ArrayList;
import java.util.UUID;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@RestController
@RequestMapping("/api/calendar")
public class CalendarController {
    private final JdbcClient jdbcClient;
    private final AuthService authService;
    private final AutomationEngine automationEngine;
    public CalendarController(JdbcClient jdbcClient, AuthService authService, AutomationEngine automationEngine) { this.jdbcClient = jdbcClient; this.authService = authService; this.automationEngine = automationEngine; }

    @GetMapping("/events")
    public List<CalendarEvent> events(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId, @RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        Instant start = from == null ? Instant.now().minus(java.time.Duration.ofDays(7)) : from;
        Instant end = to == null ? Instant.now().plus(java.time.Duration.ofDays(30)) : to;
        return jdbcClient.sql("""
                SELECT id, title, description, planned_start_at, planned_end_at, all_day, status, sync_status,
                       google_event_id, task_reference, task_reference_type, category_id, notes
                FROM scheduled_work WHERE workspace_id = :workspaceId AND deleted_at IS NULL AND planned_start_at < :end AND planned_end_at > :start
                ORDER BY planned_start_at
                """).param("workspaceId", workspace.id()).param("start", java.sql.Timestamp.from(start)).param("end", java.sql.Timestamp.from(end))
                .query((rs, rowNum) -> buildEvent(workspace.id(), rs.getString("id"), rs.getString("title"),
                        rs.getString("description"), rs.getTimestamp("planned_start_at").toInstant(),
                        rs.getTimestamp("planned_end_at").toInstant(), rs.getBoolean("all_day"),
                        rs.getString("status"), rs.getString("sync_status"), rs.getString("google_event_id"),
                        rs.getString("task_reference"), rs.getString("task_reference_type"), rs.getString("category_id"),
                        rs.getString("notes"))).list();
    }
    public record CalendarEvent(String id, String title, String description, Instant start, Instant end,
            boolean allDay, String status, String syncStatus, String googleEventId, String taskReference,
            String taskReferenceType, String categoryId, String categoryName, String notes, List<TagRef> tags,
            List<AttendeeRef> attendees, List<String> taskIds) {}
    public record TagRef(String id, String name, String color) {}
    public record AttendeeRef(String id, String userId, String email, String displayName, String type) {}

    @PostMapping("/events")
    public CalendarEvent create(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId, @Valid @RequestBody EventInput input) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        return save(null, workspace, user.id(), input);
    }

    @PutMapping("/events/{eventId}")
    public CalendarEvent update(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId, @PathVariable String eventId, @Valid @RequestBody EventInput input) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        int changed = jdbcClient.sql("SELECT count(*) FROM scheduled_work WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL")
                .param("id", eventId).param("workspaceId", workspace.id()).query(Integer.class).single();
        if (changed == 0) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Evento não encontrado.");
        return save(eventId, workspace, user.id(), input);
    }

    @DeleteMapping("/events/{eventId}")
    public void delete(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId, @PathVariable String eventId) {
        AuthService.WorkspaceRow workspace = authService.workspaceFor(user.id(), workspaceId);
        int changed = jdbcClient.sql("UPDATE scheduled_work SET deleted_at = now(), status = 'CANCELLED', updated_at = now() WHERE id = :id AND workspace_id = :workspaceId AND google_event_id IS NULL AND deleted_at IS NULL")
                .param("id", eventId).param("workspaceId", workspace.id()).update();
        if (changed == 0) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Evento não encontrado ou gerenciado pelo Google.");
    }

    private CalendarEvent save(String existingId, AuthService.WorkspaceRow workspace, String userId, EventInput input) {
        if (!input.end().isAfter(input.start())) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "O fim deve ser posterior ao início.");
        String status = normalizeStatus(input.status());
        var reference = TaskReferenceParser.parse(input.title(), input.description());
        String id = existingId == null ? UUID.randomUUID().toString() : existingId;
        if (existingId == null) {
            jdbcClient.sql("INSERT INTO scheduled_work (id, tenant, tenant_owner, workspace_id, created_by_user_id, title, description, planned_start_at, planned_end_at, all_day, task_reference, task_reference_type, category_id, notes, status, sync_status) VALUES (:id, :tenant, 'TimeBridge', :workspaceId, :userId, :title, :description, :start, :end, :allDay, :reference, :referenceType, :categoryId, :notes, :status, 'PENDING')")
                    .param("id", id).param("tenant", workspace.accountId()).param("workspaceId", workspace.id()).param("userId", userId).param("title", input.title().trim()).param("description", input.description()).param("start", java.sql.Timestamp.from(input.start())).param("end", java.sql.Timestamp.from(input.end())).param("allDay", input.allDay()).param("reference", reference.value()).param("referenceType", reference.type()).param("categoryId", input.categoryId()).param("notes", input.notes()).param("status", status).update();
        } else {
            jdbcClient.sql("UPDATE scheduled_work SET title = :title, description = :description, planned_start_at = :start, planned_end_at = :end, all_day = :allDay, task_reference = :reference, task_reference_type = :referenceType, category_id = :categoryId, notes = :notes, status = :status, updated_at = now() WHERE id = :id AND workspace_id = :workspaceId")
                    .param("id", id).param("workspaceId", workspace.id()).param("title", input.title().trim()).param("description", input.description()).param("start", java.sql.Timestamp.from(input.start())).param("end", java.sql.Timestamp.from(input.end())).param("allDay", input.allDay()).param("reference", reference.value()).param("referenceType", reference.type()).param("categoryId", input.categoryId()).param("notes", input.notes()).param("status", status).update();
        }
        replaceRelations(workspace, userId, id, input);
        automationEngine.execute(workspace.id(), workspace.accountId(), userId, id,
                existingId == null ? "EVENT_CREATED" : "EVENT_UPDATED");
        return buildEvent(workspace.id(), id, input.title().trim(), input.description(), input.start(), input.end(),
                input.allDay(), status, existingId == null ? "PENDING" : "SYNCED", null,
                reference.value(), reference.type(), input.categoryId(), input.notes());
    }

    private void replaceRelations(AuthService.WorkspaceRow workspace, String userId, String eventId, EventInput input) {
        jdbcClient.sql("DELETE FROM tags_link WHERE entity_type = 'SCHEDULED_WORK' AND entity_id = :eventId").param("eventId", eventId).update();
        for (String tagId : safe(input.tagIds())) jdbcClient.sql("""
                INSERT INTO tags_link (tenant, tenant_owner, tag_id, entity_type, entity_id, created_by)
                SELECT :tenant, 'TimeBridge', id, 'SCHEDULED_WORK', :eventId, :userId FROM tags
                WHERE id = :tagId AND workspace_id = :workspaceId AND deleted_at IS NULL
                """).param("tenant", workspace.accountId()).param("eventId", eventId).param("userId", userId)
                .param("tagId", tagId).param("workspaceId", workspace.id()).update();
        jdbcClient.sql("DELETE FROM scheduled_work_tasks WHERE scheduled_work_id = :eventId").param("eventId", eventId).update();
        for (String taskId : safe(input.taskIds())) jdbcClient.sql("""
                INSERT INTO scheduled_work_tasks (scheduled_work_id, work_task_id)
                SELECT :eventId, id FROM work_tasks WHERE id = :taskId AND workspace_id = :workspaceId
                """).param("eventId", eventId).param("taskId", taskId).param("workspaceId", workspace.id()).update();
        jdbcClient.sql("DELETE FROM scheduled_work_attendees WHERE scheduled_work_id = :eventId").param("eventId", eventId).update();
        for (String memberId : safe(input.memberIds())) jdbcClient.sql("""
                INSERT INTO scheduled_work_attendees (scheduled_work_id, user_id, display_name, attendee_type)
                SELECT :eventId, u.id, u.name, 'MEMBER' FROM workspace_users wu JOIN users u ON u.id = wu.user_id
                WHERE u.id = :memberId AND wu.workspace_id = :workspaceId AND wu.status = 'ACTIVE'
                """).param("eventId", eventId).param("memberId", memberId).param("workspaceId", workspace.id()).update();
        for (String guest : safe(input.guests())) {
            String email = guest == null ? "" : guest.trim().toLowerCase();
            if (!email.isBlank()) jdbcClient.sql("INSERT INTO scheduled_work_attendees (scheduled_work_id, email, display_name, attendee_type) VALUES (:eventId, :email, :email, 'GUEST') ON CONFLICT DO NOTHING")
                    .param("eventId", eventId).param("email", email).update();
        }
    }

    private CalendarEvent buildEvent(String workspaceId, String id, String title, String description, Instant start,
            Instant end, boolean allDay, String status, String syncStatus, String googleEventId,
            String taskReference, String taskReferenceType, String categoryId, String notes) {
        String categoryName = categoryId == null ? null : jdbcClient.sql("SELECT name FROM categories WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL")
                .param("id", categoryId).param("workspaceId", workspaceId).query(String.class).optional().orElse(null);
        List<TagRef> tags = jdbcClient.sql("SELECT t.id, t.name, t.color FROM tags_link tl JOIN tags t ON t.id = tl.tag_id WHERE tl.entity_type = 'SCHEDULED_WORK' AND tl.entity_id = :id AND t.deleted_at IS NULL ORDER BY t.name")
                .param("id", id).query((rs, row) -> new TagRef(rs.getString("id"), rs.getString("name"), rs.getString("color"))).list();
        List<AttendeeRef> attendees = jdbcClient.sql("SELECT id, user_id, email, display_name, attendee_type FROM scheduled_work_attendees WHERE scheduled_work_id = :id ORDER BY attendee_type, display_name")
                .param("id", id).query((rs, row) -> new AttendeeRef(rs.getString("id"), rs.getString("user_id"), rs.getString("email"), rs.getString("display_name"), rs.getString("attendee_type"))).list();
        List<String> taskIds = jdbcClient.sql("SELECT work_task_id FROM scheduled_work_tasks WHERE scheduled_work_id = :id")
                .param("id", id).query(String.class).list();
        return new CalendarEvent(id, title, description, start, end, allDay, status, syncStatus, googleEventId,
                taskReference, taskReferenceType, categoryId, categoryName, notes, tags, attendees, taskIds);
    }
    private static List<String> safe(List<String> values) { return values == null ? List.of() : values; }

    private static String normalizeStatus(String value) {
        if (value == null || value.isBlank()) return "SCHEDULED";
        return switch (value.toUpperCase()) {
            case "SCHEDULED", "IN_PROGRESS", "FINISHED", "CANCELLED" -> value.toUpperCase();
            default -> throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Status de evento inválido.");
        };
    }

    public record EventInput(@NotBlank String title, String description, @NotNull Instant start, @NotNull Instant end,
            boolean allDay, String status, String categoryId, String notes, List<String> tagIds, List<String> taskIds,
            List<String> memberIds, List<String> guests) {}
}
