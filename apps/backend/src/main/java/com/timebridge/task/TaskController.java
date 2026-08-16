package com.timebridge.task;

import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping("/api/tasks")
public class TaskController {
    private static final String APPLICATION_ID = "TimeBridge";
    private final JdbcClient jdbc;
    private final AuthService auth;

    public TaskController(JdbcClient jdbc, AuthService auth) {
        this.jdbc = jdbc;
        this.auth = auth;
    }

    @GetMapping
    public List<TaskItem> list(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @RequestParam(required = false) String query,
            @RequestParam(required = false) String status) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        String search = query == null ? "" : query.trim();
        String taskStatus = status == null ? "" : status.trim().toUpperCase();
        List<TaskItem> local = jdbc.sql("""
                SELECT wt.id, wt.identifier, wt.title, wt.description, wt.status, wt.due_at, wt.completed_at,
                       wt.created_at, wt.updated_at, wt.assignee_user_id, u.name assignee_name, wt.category_id,
                       c.name category_name, count(swt.scheduled_work_id) event_count
                FROM work_tasks wt LEFT JOIN users u ON u.id = wt.assignee_user_id
                LEFT JOIN categories c ON c.id = wt.category_id AND c.deleted_at IS NULL
                LEFT JOIN scheduled_work_tasks swt ON swt.work_task_id = wt.id
                WHERE wt.workspace_id = :workspaceId
                  AND (:query = '' OR lower(wt.title) LIKE lower('%' || :query || '%') OR lower(coalesce(wt.identifier, '')) LIKE lower('%' || :query || '%'))
                  AND (:status = '' OR wt.status = :status)
                GROUP BY wt.id, u.name, c.name ORDER BY wt.updated_at DESC LIMIT 200
                """).param("workspaceId", workspace.id()).param("query", search).param("status", taskStatus)
                .query((rs, row) -> new TaskItem(rs.getString("id"), rs.getString("identifier"), rs.getString("title"),
                        rs.getString("description"), null, rs.getString("status"), "TimeBridge", "LOCAL",
                        timestamp(rs, "due_at"), timestamp(rs, "completed_at"), rs.getString("assignee_user_id"),
                        rs.getString("assignee_name"), rs.getString("category_id"), rs.getString("category_name"),
                        rs.getInt("event_count"), tags(rs.getString("id")), rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant())).list();
        if (!taskStatus.isBlank()) return local;
        List<TaskItem> external = jdbc.sql("""
                SELECT id, external_task_id, title, url, status, project_name, created_at, updated_at
                FROM external_tasks WHERE workspace_id = :workspaceId
                  AND (:query = '' OR lower(title) LIKE lower('%' || :query || '%') OR lower(external_task_id) LIKE lower('%' || :query || '%'))
                ORDER BY updated_at DESC LIMIT 200
                """).param("workspaceId", workspace.id()).param("query", search)
                .query((rs, row) -> new TaskItem(rs.getString("id"), rs.getString("external_task_id"), rs.getString("title"),
                        null, rs.getString("url"), rs.getString("status"), rs.getString("project_name"), "CLICKUP",
                        null, null, null, null, null, null, 0, List.of(), rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("updated_at").toInstant())).list();
        return java.util.stream.Stream.concat(local.stream(), external.stream())
                .sorted((left, right) -> right.updatedAt().compareTo(left.updatedAt())).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskItem create(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @Valid @RequestBody TaskInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        String id = UUID.randomUUID().toString();
        String identifier = input.identifier() == null || input.identifier().isBlank()
                ? "TB-" + jdbc.sql("SELECT count(*) + 1 FROM work_tasks WHERE workspace_id = :workspaceId")
                        .param("workspaceId", workspace.id()).query(Long.class).single()
                : input.identifier().trim();
        jdbc.sql("""
                INSERT INTO work_tasks (id, tenant, tenant_owner, workspace_id, created_by_user_id, assignee_user_id,
                    category_id, identifier, title, description, status, due_at, completed_at)
                VALUES (:id, :tenant, :owner, :workspaceId, :userId, :assigneeId, :categoryId, :identifier,
                    :title, :description, :status, :dueAt, :completedAt)
                """).param("id", id).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID)
                .param("workspaceId", workspace.id()).param("userId", user.id()).param("assigneeId", input.assigneeUserId())
                .param("categoryId", input.categoryId()).param("identifier", identifier).param("title", input.title().trim())
                .param("description", input.description()).param("status", normalizedStatus(input.status()))
                .param("dueAt", sqlTimestamp(input.dueAt())).param("completedAt", completedAt(input.status(), null)).update();
        replaceTags(workspace, user.id(), id, input.tagIds());
        return find(workspace.id(), id);
    }

    @PutMapping("/{id}")
    public TaskItem update(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id,
            @Valid @RequestBody TaskInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        Instant previousCompletedAt = jdbc.sql("SELECT completed_at FROM work_tasks WHERE id = :id AND workspace_id = :workspaceId")
                .param("id", id).param("workspaceId", workspace.id()).query((rs, row) -> timestamp(rs, "completed_at"))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tarefa não encontrada."));
        int changed = jdbc.sql("""
                UPDATE work_tasks SET identifier = :identifier, title = :title, description = :description,
                    status = :status, due_at = :dueAt, completed_at = :completedAt,
                    assignee_user_id = :assigneeId, category_id = :categoryId, updated_at = now()
                WHERE id = :id AND workspace_id = :workspaceId
                """).param("identifier", input.identifier()).param("title", input.title().trim())
                .param("description", input.description()).param("status", normalizedStatus(input.status()))
                .param("dueAt", sqlTimestamp(input.dueAt())).param("completedAt", completedAt(input.status(), previousCompletedAt))
                .param("assigneeId", input.assigneeUserId()).param("categoryId", input.categoryId())
                .param("id", id).param("workspaceId", workspace.id()).update();
        requireChanged(changed);
        replaceTags(workspace, user.id(), id, input.tagIds());
        return find(workspace.id(), id);
    }

    @PutMapping("/{id}/status")
    public TaskItem status(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id,
            @RequestBody TaskStatusInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        String taskStatus = normalizedStatus(input.status());
        int changed = jdbc.sql("UPDATE work_tasks SET status = :status, completed_at = CASE WHEN :status = 'DONE' THEN coalesce(completed_at, now()) ELSE NULL END, updated_at = now() WHERE id = :id AND workspace_id = :workspaceId")
                .param("status", taskStatus).param("id", id).param("workspaceId", workspace.id()).update();
        requireChanged(changed);
        return find(workspace.id(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        requireChanged(jdbc.sql("DELETE FROM work_tasks WHERE id = :id AND workspace_id = :workspaceId")
                .param("id", id).param("workspaceId", workspace.id()).update());
    }

    private TaskItem find(String workspaceId, String id) {
        return jdbc.sql("""
                SELECT wt.id, wt.identifier, wt.title, wt.description, wt.status, wt.due_at, wt.completed_at,
                       wt.created_at, wt.updated_at, wt.assignee_user_id, u.name assignee_name,
                       wt.category_id, c.name category_name, count(swt.scheduled_work_id) event_count
                FROM work_tasks wt LEFT JOIN users u ON u.id = wt.assignee_user_id
                LEFT JOIN categories c ON c.id = wt.category_id AND c.deleted_at IS NULL
                LEFT JOIN scheduled_work_tasks swt ON swt.work_task_id = wt.id
                WHERE wt.id = :id AND wt.workspace_id = :workspaceId GROUP BY wt.id, u.name, c.name
                """).param("id", id).param("workspaceId", workspaceId).query((rs, row) -> new TaskItem(
                        rs.getString("id"), rs.getString("identifier"), rs.getString("title"), rs.getString("description"),
                        null, rs.getString("status"), "TimeBridge", "LOCAL", timestamp(rs, "due_at"),
                        timestamp(rs, "completed_at"), rs.getString("assignee_user_id"), rs.getString("assignee_name"),
                        rs.getString("category_id"), rs.getString("category_name"), rs.getInt("event_count"), tags(rs.getString("id")),
                        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant())).single();
    }

    private void replaceTags(AuthService.WorkspaceRow workspace, String userId, String taskId, List<String> tagIds) {
        jdbc.sql("DELETE FROM tags_link WHERE entity_type = 'WORK_TASK' AND entity_id = :taskId").param("taskId", taskId).update();
        if (tagIds == null) return;
        for (String tagId : tagIds) jdbc.sql("""
                INSERT INTO tags_link (tenant, tenant_owner, tag_id, entity_type, entity_id, created_by)
                SELECT :tenant, :owner, id, 'WORK_TASK', :taskId, :userId FROM tags
                WHERE id = :tagId AND workspace_id = :workspaceId AND deleted_at IS NULL
                """).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID).param("taskId", taskId)
                .param("userId", userId).param("tagId", tagId).param("workspaceId", workspace.id()).update();
    }
    private List<TagRef> tags(String taskId) {
        return jdbc.sql("SELECT t.id, t.name, t.color FROM tags_link tl JOIN tags t ON t.id = tl.tag_id WHERE tl.entity_type = 'WORK_TASK' AND tl.entity_id = :taskId AND t.deleted_at IS NULL ORDER BY t.name")
                .param("taskId", taskId).query((rs, row) -> new TagRef(rs.getString("id"), rs.getString("name"), rs.getString("color"))).list();
    }
    private static void requireChanged(int changed) {
        if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tarefa local não encontrada.");
    }
    private static Instant completedAt(String status, Instant previous) {
        return "DONE".equals(normalizedStatus(status)) ? (previous == null ? Instant.now() : previous) : null;
    }
    private static String normalizedStatus(String status) {
        String value = status == null || status.isBlank() ? "OPEN" : status.trim().toUpperCase();
        if (!List.of("OPEN", "IN_PROGRESS", "DONE", "CANCELLED").contains(value))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status inválido.");
        return value;
    }
    private static java.sql.Timestamp sqlTimestamp(Instant instant) { return instant == null ? null : java.sql.Timestamp.from(instant); }
    private static Instant timestamp(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
        var value = rs.getTimestamp(column); return value == null ? null : value.toInstant();
    }

    public record TaskItem(String id, String identifier, String title, String description, String url, String status,
            String projectName, String source, Instant dueAt, Instant completedAt, String assigneeUserId,
            String assigneeName, String categoryId, String categoryName, int eventCount, List<TagRef> tags, Instant createdAt, Instant updatedAt) {}
    public record TagRef(String id, String name, String color) {}
    public record TaskInput(String identifier, @NotBlank @Size(max = 1000) String title, String description,
            String status, Instant dueAt, String assigneeUserId, String categoryId, List<String> tagIds) {}
    public record TaskStatusInput(@NotBlank String status) {}
}
