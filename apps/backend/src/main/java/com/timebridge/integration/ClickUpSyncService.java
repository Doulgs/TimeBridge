package com.timebridge.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timebridge.auth.AuthService;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

@Service
public class ClickUpSyncService {
    private static final String CLICKUP = "CLICKUP";
    private static final String OWNER = "TimeBridge";
    private final JdbcClient jdbcClient;
    private final TokenEncryptionService tokenEncryptionService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public ClickUpSyncService(JdbcClient jdbcClient, TokenEncryptionService tokenEncryptionService) {
        this.jdbcClient = jdbcClient;
        this.tokenEncryptionService = tokenEncryptionService;
    }

    @Scheduled(initialDelayString = "${timebridge.sync.clickup.initial-delay:20s}", fixedDelayString = "${timebridge.sync.clickup.fixed-delay:30m}")
    public void syncConnectedWorkspaces() {
        jdbcClient.sql("SELECT id, workspace_id, tenant, access_token_encrypted FROM workspace_integrations WHERE provider = 'CLICKUP' AND status = 'CONNECTED'")
                .query((rs, row) -> new Integration(rs.getString("id"), rs.getString("workspace_id"), rs.getString("tenant"), rs.getString("access_token_encrypted")))
                .list().forEach(integration -> {
                    try { sync(integration); }
                    catch (RuntimeException exception) { log(integration, "CLICKUP_TASK", "PULL", "FAILED", errorMessage(exception)); }
                });
    }

    @Transactional
    public SyncResult syncForUser(AuthService.WorkspaceRow workspace) {
        Integration integration = jdbcClient.sql("SELECT id, workspace_id, tenant, access_token_encrypted FROM workspace_integrations WHERE workspace_id = :workspaceId AND provider = 'CLICKUP' AND status = 'CONNECTED' ORDER BY updated_at DESC LIMIT 1")
                .param("workspaceId", workspace.id())
                .query((rs, row) -> new Integration(rs.getString("id"), rs.getString("workspace_id"), rs.getString("tenant"), rs.getString("access_token_encrypted")))
                .optional().orElseThrow(() -> new IllegalStateException("Conecte o ClickUp antes de sincronizar."));
        return sync(integration);
    }

    private SyncResult sync(Integration integration) {
        String token = tokenEncryptionService.decrypt(integration.accessTokenEncrypted());
        JsonNode teams = get(token, "https://api.clickup.com/api/v2/team");
        int imported = 0;
        int teamCount = 0;
        for (JsonNode team : teams.path("teams")) {
            String teamId = team.path("id").asText();
            if (teamId.isBlank()) continue;
            teamCount++;
            int page = 0;
            boolean lastPage;
            do {
                JsonNode result = get(token, "https://api.clickup.com/api/v2/team/" + teamId + "/task?include_closed=true&page=" + page);
                for (JsonNode task : result.path("tasks")) {
                    if (upsertTask(integration, task)) imported++;
                }
                lastPage = result.path("last_page").asBoolean(true);
                page++;
            } while (!lastPage && page < 50);
        }
        log(integration, "CLICKUP_TASK", "PULL", "SUCCESS", null);
        return new SyncResult(teamCount, imported);
    }

    private JsonNode get(String token, String url) {
        String result = RestClient.create().get().uri(java.net.URI.create(url))
                .header("Authorization", token).retrieve().body(String.class);
        try { return objectMapper.readTree(result); }
        catch (Exception exception) { throw new IllegalStateException("Resposta inválida do ClickUp.", exception); }
    }

    private boolean upsertTask(Integration integration, JsonNode task) {
        String externalId = task.path("id").asText();
        if (externalId.isBlank()) return false;
        String title = task.path("name").asText("Tarefa sem título");
        String url = task.path("url").asText(null);
        String status = task.path("status").path("status").asText(null);
        String project = task.path("list").path("name").asText(null);
        String existing = jdbcClient.sql("SELECT id FROM external_tasks WHERE workspace_id = :workspaceId AND provider = 'CLICKUP' AND external_task_id = :externalId")
                .param("workspaceId", integration.workspaceId()).param("externalId", externalId).query(String.class).optional().orElse(null);
        String payload;
        try { payload = objectMapper.writeValueAsString(task); }
        catch (Exception exception) { payload = "{}"; }
        if (existing != null) {
            jdbcClient.sql("UPDATE external_tasks SET title = :title, url = :url, status = :status, project_name = :project, raw_payload = CAST(:payload AS jsonb), last_synced_at = now(), updated_at = now() WHERE id = :id")
                    .param("id", existing).param("title", title).param("url", url).param("status", status).param("project", project).param("payload", payload).update();
            return true;
        }
        jdbcClient.sql("INSERT INTO external_tasks (id, tenant, tenant_owner, workspace_id, integration_id, provider, external_task_id, title, url, status, project_name, raw_payload, last_synced_at) VALUES (:id, :tenant, :owner, :workspaceId, :integrationId, 'CLICKUP', :externalId, :title, :url, :status, :project, CAST(:payload AS jsonb), now())")
                .param("id", UUID.randomUUID().toString()).param("tenant", integration.tenant()).param("owner", OWNER).param("workspaceId", integration.workspaceId()).param("integrationId", integration.id()).param("externalId", externalId).param("title", title).param("url", url).param("status", status).param("project", project).param("payload", payload).update();
        return true;
    }

    private void log(Integration integration, String entityType, String operation, String status, String error) {
        jdbcClient.sql("INSERT INTO integration_sync_logs (id, tenant, tenant_owner, workspace_id, integration_id, entity_type, operation, status, error_message) VALUES (:id, :tenant, :owner, :workspaceId, :integrationId, :entityType, :operation, :status, :error)")
                .param("id", UUID.randomUUID().toString()).param("tenant", integration.tenant()).param("owner", OWNER).param("workspaceId", integration.workspaceId()).param("integrationId", integration.id()).param("entityType", entityType).param("operation", operation).param("status", status).param("error", error == null ? null : error.substring(0, Math.min(error.length(), 4000))).update();
    }

    private static String errorMessage(Throwable error) {
        StringBuilder message = new StringBuilder();
        for (Throwable current = error; current != null; current = current.getCause()) {
            if (!message.isEmpty()) message.append(" | ");
            message.append(current.getMessage());
        }
        return message.toString();
    }

    private record Integration(String id, String workspaceId, String tenant, String accessTokenEncrypted) {}
    public record SyncResult(int teams, int tasks) {}
}
