package com.timebridge.automation;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timebridge.auth.AuthService;
import com.timebridge.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.List;
import java.util.Map;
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
@RequestMapping("/api/automations")
public class AutomationController {
    private static final String APPLICATION_ID = "TimeBridge";
    private final JdbcClient jdbc;
    private final AuthService auth;
    private final ObjectMapper mapper = new ObjectMapper();

    public AutomationController(JdbcClient jdbc, AuthService auth) {
        this.jdbc = jdbc;
        this.auth = auth;
    }

    @GetMapping
    @Transactional
    public List<AutomationItem> list(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        ensureDefault(workspace, user.id());
        return jdbc.sql("SELECT id, name, description, enabled, trigger_type, definition, created_at, updated_at FROM workspace_automations WHERE workspace_id = :workspaceId ORDER BY created_at")
                .param("workspaceId", workspace.id()).query((rs, row) -> new AutomationItem(rs.getString("id"),
                        rs.getString("name"), rs.getString("description"), rs.getBoolean("enabled"),
                        rs.getString("trigger_type"), read(rs.getString("definition")),
                        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant())).list();
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public AutomationItem create(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @Valid @RequestBody AutomationInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        return save(null, workspace, user.id(), input);
    }

    @PutMapping("/{id}")
    @Transactional
    public AutomationItem update(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id,
            @Valid @RequestBody AutomationInput input) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        return save(id, workspace, user.id(), input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String workspaceId, @PathVariable String id) {
        var workspace = auth.workspaceFor(user.id(), workspaceId);
        int changed = jdbc.sql("DELETE FROM workspace_automations WHERE id = :id AND workspace_id = :workspaceId")
                .param("id", id).param("workspaceId", workspace.id()).update();
        if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Automação não encontrada.");
    }

    private AutomationItem save(String existingId, AuthService.WorkspaceRow workspace, String userId, AutomationInput input) {
        String id = existingId == null ? UUID.randomUUID().toString() : existingId;
        Map<String, Object> definition = Map.of("trigger", input.triggerType(), "conditions", input.conditions(), "actions", input.actions());
        String json = write(definition);
        if (existingId == null) {
            jdbc.sql("""
                    INSERT INTO workspace_automations (id, tenant, tenant_owner, workspace_id, name, description,
                        enabled, trigger_type, definition, created_by_user_id)
                    VALUES (:id, :tenant, :owner, :workspaceId, :name, :description, :enabled, :triggerType,
                        CAST(:definition AS jsonb), :userId)
                    """).param("id", id).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID)
                    .param("workspaceId", workspace.id()).param("name", input.name().trim()).param("description", input.description())
                    .param("enabled", input.enabled()).param("triggerType", input.triggerType()).param("definition", json)
                    .param("userId", userId).update();
        } else {
            int changed = jdbc.sql("""
                    UPDATE workspace_automations SET name = :name, description = :description, enabled = :enabled,
                        trigger_type = :triggerType, definition = CAST(:definition AS jsonb), updated_at = now()
                    WHERE id = :id AND workspace_id = :workspaceId
                    """).param("name", input.name().trim()).param("description", input.description()).param("enabled", input.enabled())
                    .param("triggerType", input.triggerType()).param("definition", json).param("id", id)
                    .param("workspaceId", workspace.id()).update();
            if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Automação não encontrada.");
            jdbc.sql("DELETE FROM automation_conditions WHERE automation_id = :id").param("id", id).update();
            jdbc.sql("DELETE FROM automation_actions WHERE automation_id = :id").param("id", id).update();
        }
        int position = 0;
        for (StepInput condition : input.conditions()) jdbc.sql("INSERT INTO automation_conditions (automation_id, position, condition_type, operator, configuration) VALUES (:id, :position, :type, :operator, CAST(:configuration AS jsonb))")
                .param("id", id).param("position", position++).param("type", condition.type()).param("operator", condition.operator())
                .param("configuration", write(condition.configuration())).update();
        position = 0;
        for (StepInput action : input.actions()) jdbc.sql("INSERT INTO automation_actions (automation_id, position, action_type, configuration) VALUES (:id, :position, :type, CAST(:configuration AS jsonb))")
                .param("id", id).param("position", position++).param("type", action.type()).param("configuration", write(action.configuration())).update();
        return new AutomationItem(id, input.name().trim(), input.description(), input.enabled(), input.triggerType(), definition, Instant.now(), Instant.now());
    }

    private void ensureDefault(AuthService.WorkspaceRow workspace, String userId) {
        long count = jdbc.sql("SELECT count(*) FROM workspace_automations WHERE workspace_id = :workspaceId")
                .param("workspaceId", workspace.id()).query(Long.class).single();
        if (count > 0) return;
        String tagId = jdbc.sql("SELECT id FROM tags WHERE workspace_id = :workspaceId AND lower(name) = lower('Sem tarefa vinculada') AND deleted_at IS NULL")
                .param("workspaceId", workspace.id()).query(String.class).optional().orElseGet(() -> {
                    String id = UUID.randomUUID().toString();
                    jdbc.sql("""
                            INSERT INTO tags (id, tenant, tenant_owner, account_id, workspace_id, name, description,
                                color, status, created_by)
                            VALUES (:id, :tenant, :owner, :accountId, :workspaceId, 'Sem tarefa vinculada',
                                'Aplicada pela automação padrão quando o evento não contém referência [] válida.',
                                '#F59E0B', 'ACTIVE', :userId)
                            """).param("id", id).param("tenant", workspace.accountId()).param("owner", APPLICATION_ID)
                            .param("accountId", workspace.accountId()).param("workspaceId", workspace.id())
                            .param("userId", userId).update();
                    return id;
                });
        save(null, workspace, userId, new AutomationInput("Evento sem tarefa", "Adiciona uma tag configurável quando nenhuma referência válida é encontrada.", true, "EVENT_CREATED",
                List.of(new StepInput("TASK_REFERENCE", "NOT_EXISTS", Map.of())),
                List.of(new StepInput("ADD_TAG", "EXECUTE", Map.of("tagId", tagId)))));
    }
    private String write(Object value) {
        try { return mapper.writeValueAsString(value); }
        catch (Exception exception) { throw new IllegalStateException("Definição inválida.", exception); }
    }
    private Map<String, Object> read(String value) {
        try { return mapper.readValue(value, new TypeReference<>() {}); }
        catch (Exception exception) { return Map.of(); }
    }

    public record AutomationItem(String id, String name, String description, boolean enabled, String triggerType,
            Map<String, Object> definition, Instant createdAt, Instant updatedAt) {}
    public record AutomationInput(@NotBlank String name, String description, boolean enabled, @NotBlank String triggerType,
            List<StepInput> conditions, List<StepInput> actions) {
        public AutomationInput { conditions = conditions == null ? List.of() : conditions; actions = actions == null ? List.of() : actions; }
    }
    public record StepInput(@NotBlank String type, @NotBlank String operator, Map<String, Object> configuration) {
        public StepInput { configuration = configuration == null ? Map.of() : configuration; }
    }
}
