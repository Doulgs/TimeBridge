CREATE TABLE calendars (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL,
    integration_id VARCHAR(100) NOT NULL,
    external_calendar_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    timezone VARCHAR(64),
    enabled BOOLEAN NOT NULL DEFAULT true,
    primary_calendar BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT uq_calendars_workspace_external UNIQUE (workspace_id, external_calendar_id),
    CONSTRAINT fk_calendars_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_calendars_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_calendars_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
    CONSTRAINT fk_calendars_integration FOREIGN KEY (integration_id) REFERENCES workspace_integrations(id) ON DELETE RESTRICT
);
