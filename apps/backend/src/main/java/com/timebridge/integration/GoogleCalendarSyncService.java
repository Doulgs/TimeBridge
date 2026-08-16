package com.timebridge.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timebridge.auth.AuthService;
import com.timebridge.automation.AutomationEngine;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

@Service
public class GoogleCalendarSyncService {
    private static final String GOOGLE = "GOOGLE";
    private static final String OWNER = "TimeBridge";
    private final JdbcClient jdbcClient;
    private final TokenEncryptionService tokenEncryptionService;
    private final String googleClientId;
    private final String googleClientSecret;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final AutomationEngine automationEngine;

    public GoogleCalendarSyncService(JdbcClient jdbcClient, TokenEncryptionService tokenEncryptionService,
            AutomationEngine automationEngine,
            @Value("${timebridge.oauth.google.client-id:}") String googleClientId,
            @Value("${timebridge.oauth.google.client-secret:}") String googleClientSecret) {
        this.jdbcClient = jdbcClient;
        this.tokenEncryptionService = tokenEncryptionService;
        this.automationEngine = automationEngine;
        this.googleClientId = googleClientId;
        this.googleClientSecret = googleClientSecret;
    }

    @Scheduled(initialDelayString = "${timebridge.sync.google.initial-delay:10s}", fixedDelayString = "${timebridge.sync.google.fixed-delay:15m}")
    public void syncConnectedWorkspaces() {
        jdbcClient.sql("SELECT id, workspace_id, tenant, access_token_encrypted, refresh_token_encrypted, token_expires_at FROM workspace_integrations WHERE provider = 'GOOGLE' AND status = 'CONNECTED'")
                .query((rs, row) -> integration(rs))
                .list().forEach(integration -> {
                    try { sync(integration, Instant.now().minusSeconds(60L * 60 * 24 * 30), Instant.now().plusSeconds(60L * 60 * 24 * 180)); }
                    catch (RuntimeException exception) { log(integration, "GOOGLE_CALENDAR", null, "PULL", "FAILED", errorMessage(exception)); }
                });
    }

    @Transactional
    public SyncResult syncForUser(AuthService.WorkspaceRow workspace, String userId, Instant from, Instant to) {
        Integration integration = jdbcClient.sql("SELECT id, workspace_id, tenant, access_token_encrypted, refresh_token_encrypted, token_expires_at FROM workspace_integrations WHERE workspace_id = :workspaceId AND provider = 'GOOGLE' AND status = 'CONNECTED' ORDER BY updated_at DESC LIMIT 1")
                .param("workspaceId", workspace.id()).query((rs, row) -> integration(rs))
                .optional().orElseThrow(() -> new IllegalStateException("Conecte o Google Calendar antes de sincronizar."));
        return sync(integration, from, to);
    }

    private SyncResult sync(Integration integration, Instant from, Instant to) {
        String token = accessToken(integration);
        JsonNode calendarList = get(token, "https://www.googleapis.com/calendar/v3/users/me/calendarList");
        int calendars = 0;
        int imported = 0;
        for (JsonNode calendar : calendarList.path("items")) {
            if (calendar.path("accessRole").asText().equals("none")) continue;
            String calendarId = calendar.path("id").asText();
            if (calendarId.isBlank()) continue;
            String localCalendarId = upsertCalendar(integration, calendar);
            calendars++;
            String url = "https://www.googleapis.com/calendar/v3/calendars/" + java.net.URLEncoder.encode(calendarId, java.nio.charset.StandardCharsets.UTF_8)
                    + "/events?singleEvents=true&orderBy=startTime&timeMin=" + java.net.URLEncoder.encode(from.toString(), java.nio.charset.StandardCharsets.UTF_8)
                    + "&timeMax=" + java.net.URLEncoder.encode(to.toString(), java.nio.charset.StandardCharsets.UTF_8)
                    + "&showDeleted=true&maxResults=2500";
            JsonNode events = get(token, url);
            for (JsonNode event : events.path("items")) {
                if (upsertEvent(integration, localCalendarId, event)) imported++;
            }
        }
        log(integration, "GOOGLE_CALENDAR", null, "PULL", "SUCCESS", null);
        return new SyncResult(calendars, imported, from, to);
    }

    private JsonNode get(String token, String url) {
        String result = RestClient.create().get().uri(java.net.URI.create(url)).header("Authorization", "Bearer " + token).retrieve().body(String.class);
        try { return objectMapper.readTree(result); }
        catch (Exception exception) { throw new IllegalStateException("Resposta inválida do Google Calendar.", exception); }
    }

    private String accessToken(Integration integration) {
        if (integration.tokenExpiresAt() == null || integration.tokenExpiresAt().isAfter(Instant.now().plusSeconds(60))) {
            return tokenEncryptionService.decrypt(integration.accessTokenEncrypted());
        }
        if (integration.refreshTokenEncrypted() == null || googleClientId.isBlank() || googleClientSecret.isBlank()) {
            throw new IllegalStateException("A sessão do Google expirou. Reconecte a integração para continuar a sincronização.");
        }
        String refreshToken = tokenEncryptionService.decrypt(integration.refreshTokenEncrypted());
        String response = RestClient.create().post().uri("https://oauth2.googleapis.com/token")
                .contentType(org.springframework.http.MediaType.APPLICATION_FORM_URLENCODED)
                .body("client_id=" + java.net.URLEncoder.encode(googleClientId, java.nio.charset.StandardCharsets.UTF_8)
                        + "&client_secret=" + java.net.URLEncoder.encode(googleClientSecret, java.nio.charset.StandardCharsets.UTF_8)
                        + "&refresh_token=" + java.net.URLEncoder.encode(refreshToken, java.nio.charset.StandardCharsets.UTF_8)
                        + "&grant_type=refresh_token")
                .retrieve().body(String.class);
        try {
            JsonNode body = objectMapper.readTree(response);
            String refreshedToken = body.path("access_token").asText();
            if (refreshedToken.isBlank()) throw new IllegalStateException("O Google não retornou um novo token de acesso.");
            long expiresIn = body.path("expires_in").asLong(3600);
            jdbcClient.sql("UPDATE workspace_integrations SET access_token_encrypted = :token, token_expires_at = :expiresAt, updated_at = now() WHERE id = :id")
                    .param("id", integration.id()).param("token", tokenEncryptionService.encrypt(refreshedToken))
                    .param("expiresAt", Timestamp.from(Instant.now().plusSeconds(expiresIn))).update();
            return refreshedToken;
        } catch (Exception exception) {
            throw new IllegalStateException("Não foi possível renovar a sessão do Google. Reconecte a integração.", exception);
        }
    }

    private static Integration integration(java.sql.ResultSet resultSet) throws java.sql.SQLException {
        Timestamp expiresAt = resultSet.getTimestamp("token_expires_at");
        return new Integration(resultSet.getString("id"), resultSet.getString("workspace_id"), resultSet.getString("tenant"),
                resultSet.getString("access_token_encrypted"), resultSet.getString("refresh_token_encrypted"),
                expiresAt == null ? null : expiresAt.toInstant());
    }

    private String upsertCalendar(Integration integration, JsonNode source) {
        String externalId = source.path("id").asText();
        String existing = jdbcClient.sql("SELECT id FROM calendars WHERE workspace_id = :workspaceId AND external_calendar_id = :externalId")
                .param("workspaceId", integration.workspaceId()).param("externalId", externalId).query(String.class).optional().orElse(null);
        if (existing != null) {
            jdbcClient.sql("UPDATE calendars SET name = :name, timezone = :timezone, enabled = true, primary_calendar = :primary, updated_at = now() WHERE id = :id")
                    .param("id", existing).param("name", text(source, "summary", "Google Calendar")).param("timezone", source.path("timeZone").asText(null)).param("primary", source.path("primary").asBoolean(false)).update();
            return existing;
        }
        String id = UUID.randomUUID().toString();
        jdbcClient.sql("INSERT INTO calendars (id, tenant, tenant_owner, workspace_id, integration_id, external_calendar_id, name, timezone, primary_calendar) VALUES (:id, :tenant, :owner, :workspaceId, :integrationId, :externalId, :name, :timezone, :primary)")
                .param("id", id).param("tenant", integration.tenant()).param("owner", OWNER).param("workspaceId", integration.workspaceId()).param("integrationId", integration.id()).param("externalId", externalId).param("name", text(source, "summary", "Google Calendar")).param("timezone", source.path("timeZone").asText(null)).param("primary", source.path("primary").asBoolean(false)).update();
        return id;
    }

    private boolean upsertEvent(Integration integration, String calendarId, JsonNode source) {
        String googleEventId = source.path("id").asText();
        if (googleEventId.isBlank()) return false;
        String existing = jdbcClient.sql("SELECT id FROM scheduled_work WHERE workspace_id = :workspaceId AND google_event_id = :googleEventId")
                .param("workspaceId", integration.workspaceId()).param("googleEventId", googleEventId).query(String.class).optional().orElse(null);
        if ("cancelled".equals(source.path("status").asText())) {
            if (existing != null) jdbcClient.sql("UPDATE scheduled_work SET status = 'CANCELLED', deleted_at = now(), sync_status = 'SYNCED', updated_at = now() WHERE id = :id").param("id", existing).update();
            return existing != null;
        }
        Instant start = googleDate(source.path("start"));
        Instant end = googleDate(source.path("end"));
        if (start == null || end == null || !end.isAfter(start)) return false;
        String title = text(source, "summary", "Evento sem título");
        String description = source.path("description").asText(null);
        TaskReferenceParser.Reference reference = TaskReferenceParser.parse(title, description);
        boolean allDay = source.path("start").hasNonNull("date") && !source.path("start").hasNonNull("dateTime");
        if (existing != null) {
            jdbcClient.sql("UPDATE scheduled_work SET calendar_id = :calendarId, title = :title, description = :description, planned_start_at = :start, planned_end_at = :end, all_day = :allDay, task_reference = :reference, task_reference_type = :referenceType, status = 'SCHEDULED', sync_status = 'SYNCED', external_updated_at = :updatedAt, deleted_at = NULL, updated_at = now() WHERE id = :id")
                    .param("id", existing).param("calendarId", calendarId).param("title", title).param("description", description).param("start", Timestamp.from(start)).param("end", Timestamp.from(end)).param("allDay", allDay).param("reference", reference.value()).param("referenceType", reference.type()).param("updatedAt", timestamp(googleDate(source.path("updated")))).update();
            String creatorId = jdbcClient.sql("SELECT created_by_user_id FROM scheduled_work WHERE id = :id").param("id", existing).query(String.class).single();
            automationEngine.execute(integration.workspaceId(), integration.tenant(), creatorId, existing, "EVENT_UPDATED");
            return true;
        }
        String creatorId = jdbcClient.sql("SELECT connected_by_user_id FROM workspace_integrations WHERE id = :id").param("id", integration.id()).query(String.class).single();
        String id = UUID.randomUUID().toString();
        jdbcClient.sql("INSERT INTO scheduled_work (id, tenant, tenant_owner, workspace_id, calendar_id, created_by_user_id, title, description, planned_start_at, planned_end_at, all_day, google_event_id, task_reference, task_reference_type, sync_status, external_updated_at) VALUES (:id, :tenant, :owner, :workspaceId, :calendarId, :creatorId, :title, :description, :start, :end, :allDay, :googleEventId, :reference, :referenceType, 'SYNCED', :updatedAt)")
                .param("id", id).param("tenant", integration.tenant()).param("owner", OWNER).param("workspaceId", integration.workspaceId()).param("calendarId", calendarId).param("creatorId", creatorId).param("title", title).param("description", description).param("start", Timestamp.from(start)).param("end", Timestamp.from(end)).param("allDay", allDay).param("googleEventId", googleEventId).param("reference", reference.value()).param("referenceType", reference.type()).param("updatedAt", timestamp(googleDate(source.path("updated")))).update();
        automationEngine.execute(integration.workspaceId(), integration.tenant(), creatorId, id, "EVENT_CREATED");
        return true;
    }

    private void log(Integration integration, String entityType, String entityId, String operation, String status, String error) {
        jdbcClient.sql("INSERT INTO integration_sync_logs (id, tenant, tenant_owner, workspace_id, integration_id, entity_type, entity_id, operation, status, error_message) VALUES (:id, :tenant, :owner, :workspaceId, :integrationId, :entityType, :entityId, :operation, :status, :error)")
                .param("id", UUID.randomUUID().toString()).param("tenant", integration.tenant()).param("owner", OWNER).param("workspaceId", integration.workspaceId()).param("integrationId", integration.id()).param("entityType", entityType).param("entityId", entityId).param("operation", operation).param("status", status).param("error", error == null ? null : error.substring(0, Math.min(error.length(), 4000))).update();
    }

    private static String errorMessage(Throwable error) {
        StringBuilder message = new StringBuilder();
        for (Throwable current = error; current != null; current = current.getCause()) {
            if (!message.isEmpty()) message.append(" | ");
            message.append(current.getMessage());
        }
        return message.toString();
    }

    private static Instant googleDate(JsonNode source) {
        String instant = source.path("dateTime").asText(null);
        if (instant != null && !instant.isBlank()) return Instant.parse(instant);
        String date = source.path("date").asText(null);
        if (date != null && !date.isBlank()) return LocalDate.parse(date).atStartOfDay(ZoneOffset.UTC).toInstant();
        if (source.isTextual()) try { return Instant.parse(source.asText()); } catch (Exception ignored) { return null; }
        return null;
    }
    private static Timestamp timestamp(Instant instant) { return instant == null ? null : Timestamp.from(instant); }
    private static String text(JsonNode source, String field, String fallback) { String value = source.path(field).asText(); return value == null || value.isBlank() ? fallback : value; }
    private record Integration(String id, String workspaceId, String tenant, String accessTokenEncrypted,
            String refreshTokenEncrypted, Instant tokenExpiresAt) {}
    public record SyncResult(int calendars, int events, Instant from, Instant to) {}
}
