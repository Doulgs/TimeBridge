package com.timebridge.automation;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
public class AutomationEngine {
    private static final String OWNER = "TimeBridge";
    private final JdbcClient jdbc;
    private final ObjectMapper mapper = new ObjectMapper();
    public AutomationEngine(JdbcClient jdbc) { this.jdbc = jdbc; }

    public void execute(String workspaceId, String tenant, String userId, String eventId, String trigger) {
        EventContext event = jdbc.sql("SELECT id, title, description, task_reference, category_id, status, planned_start_at, planned_end_at FROM scheduled_work WHERE id = :id AND workspace_id = :workspaceId AND deleted_at IS NULL")
                .param("id", eventId).param("workspaceId", workspaceId).query((rs, row) -> new EventContext(
                        rs.getString("id"), rs.getString("title"), rs.getString("description"), rs.getString("task_reference"),
                        rs.getString("category_id"), rs.getString("status"), rs.getTimestamp("planned_start_at").toInstant(),
                        rs.getTimestamp("planned_end_at").toInstant())).optional().orElse(null);
        if (event == null) return;
        List<String> automationIds = jdbc.sql("SELECT id FROM workspace_automations WHERE workspace_id = :workspaceId AND enabled = true AND trigger_type = :trigger")
                .param("workspaceId", workspaceId).param("trigger", trigger).query(String.class).list();
        for (String automationId : automationIds) {
            List<Condition> conditions = jdbc.sql("SELECT condition_type, operator, configuration FROM automation_conditions WHERE automation_id = :id ORDER BY position")
                    .param("id", automationId).query((rs, row) -> new Condition(rs.getString("condition_type"), rs.getString("operator"), read(rs.getString("configuration")))).list();
            if (!conditions.stream().allMatch(condition -> matches(condition, event))) continue;
            List<Action> actions = jdbc.sql("SELECT action_type, configuration FROM automation_actions WHERE automation_id = :id ORDER BY position")
                    .param("id", automationId).query((rs, row) -> new Action(rs.getString("action_type"), read(rs.getString("configuration")))).list();
            actions.forEach(action -> perform(action, event, workspaceId, tenant, userId));
        }
    }

    private boolean matches(Condition condition, EventContext event) {
        String value = string(condition.configuration().get("value"));
        boolean base = switch (condition.type()) {
            case "TASK_REFERENCE" -> event.taskReference() != null && !event.taskReference().isBlank();
            case "TAG" -> jdbc.sql("SELECT count(*) FROM tags_link WHERE entity_type = 'SCHEDULED_WORK' AND entity_id = :id AND tag_id = :tagId")
                    .param("id", event.id()).param("tagId", value).query(Long.class).single() > 0;
            case "CATEGORY" -> value.equals(event.categoryId());
            case "TITLE" -> contains(event.title(), value);
            case "DESCRIPTION" -> contains(event.description(), value);
            case "DURATION" -> Duration.between(event.start(), event.end()).toMinutes() > number(value);
            case "FIELD" -> contains(event.title() + " " + event.description(), value);
            default -> false;
        };
        return switch (condition.operator()) {
            case "NOT_EXISTS" -> !base;
            case "EXISTS", "EQUALS", "CONTAINS", "GREATER_THAN" -> base;
            default -> false;
        };
    }

    private void perform(Action action, EventContext event, String workspaceId, String tenant, String userId) {
        String tagId = string(action.configuration().get("tagId"));
        String value = string(action.configuration().get("value"));
        switch (action.type()) {
            case "ADD_TAG" -> {
                if (tagId.isBlank() || "NONE".equals(tagId)) return;
                jdbc.sql("""
                        INSERT INTO tags_link (tenant, tenant_owner, tag_id, entity_type, entity_id, created_by)
                        SELECT :tenant, :owner, id, 'SCHEDULED_WORK', :eventId, :userId FROM tags
                        WHERE id = :tagId AND workspace_id = :workspaceId AND deleted_at IS NULL
                        ON CONFLICT DO NOTHING
                        """).param("tenant", tenant).param("owner", OWNER).param("eventId", event.id()).param("userId", userId)
                        .param("tagId", tagId).param("workspaceId", workspaceId).update();
            }
            case "REMOVE_TAG" -> jdbc.sql("DELETE FROM tags_link WHERE entity_type = 'SCHEDULED_WORK' AND entity_id = :eventId AND tag_id = :tagId")
                    .param("eventId", event.id()).param("tagId", tagId).update();
            case "CHANGE_CATEGORY" -> jdbc.sql("UPDATE scheduled_work SET category_id = (SELECT id FROM categories WHERE id = :value AND workspace_id = :workspaceId AND deleted_at IS NULL), updated_at = now() WHERE id = :eventId")
                    .param("value", value).param("workspaceId", workspaceId).param("eventId", event.id()).update();
            case "CHANGE_STATUS" -> {
                if (List.of("SCHEDULED", "IN_PROGRESS", "FINISHED", "SKIPPED", "CANCELLED").contains(value))
                    jdbc.sql("UPDATE scheduled_work SET status = :value, updated_at = now() WHERE id = :eventId")
                            .param("value", value).param("eventId", event.id()).update();
            }
            case "CREATE_TASK" -> jdbc.sql("INSERT INTO work_tasks (id, tenant, tenant_owner, workspace_id, created_by_user_id, identifier, title) VALUES (:id, :tenant, :owner, :workspaceId, :userId, :identifier, :title)")
                    .param("id", UUID.randomUUID().toString()).param("tenant", tenant).param("owner", OWNER)
                    .param("workspaceId", workspaceId).param("userId", userId).param("identifier", null)
                    .param("title", value.isBlank() ? event.title() : value).update();
            default -> { /* Future actions are persisted and can be added here without changing the editor contract. */ }
        }
    }

    private Map<String, Object> read(String value) {
        try { return mapper.readValue(value, new TypeReference<>() {}); }
        catch (Exception exception) { return Map.of(); }
    }
    private static String string(Object value) { return value == null ? "" : String.valueOf(value); }
    private static boolean contains(String source, String value) { return source != null && !value.isBlank() && source.toLowerCase().contains(value.toLowerCase()); }
    private static long number(String value) { try { return Long.parseLong(value); } catch (Exception ignored) { return 0; } }
    private record EventContext(String id, String title, String description, String taskReference, String categoryId,
            String status, Instant start, Instant end) {}
    private record Condition(String type, String operator, Map<String, Object> configuration) {}
    private record Action(String type, Map<String, Object> configuration) {}
}
