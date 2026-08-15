CREATE TABLE external_tasks (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL,
    integration_id VARCHAR(100) NOT NULL,
    provider VARCHAR(24) NOT NULL CHECK (provider IN ('CLICKUP')),
    external_task_id VARCHAR(255) NOT NULL,
    title VARCHAR(1000) NOT NULL,
    url VARCHAR(2048),
    status VARCHAR(120),
    project_name VARCHAR(255),
    raw_payload JSONB,
    last_synced_at TIMESTAMPTZ,
    CONSTRAINT uq_external_tasks_workspace_provider_task UNIQUE (workspace_id, provider, external_task_id),
    CONSTRAINT fk_external_tasks_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_external_tasks_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_external_tasks_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
    CONSTRAINT fk_external_tasks_integration FOREIGN KEY (integration_id) REFERENCES workspace_integrations(id) ON DELETE RESTRICT
);

CREATE INDEX idx_external_tasks_workspace_updated ON external_tasks(workspace_id, updated_at DESC);
