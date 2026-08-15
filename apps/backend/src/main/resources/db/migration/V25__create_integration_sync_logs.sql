CREATE TABLE integration_sync_logs (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL,
    integration_id VARCHAR(100),
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(100),
    operation VARCHAR(80) NOT NULL,
    status VARCHAR(24) NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
    request_id VARCHAR(100),
    error_message VARCHAR(4000),
    CONSTRAINT fk_integration_sync_logs_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_integration_sync_logs_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_integration_sync_logs_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
    CONSTRAINT fk_integration_sync_logs_integration FOREIGN KEY (integration_id) REFERENCES workspace_integrations(id) ON DELETE SET NULL
);

CREATE INDEX idx_integration_sync_logs_workspace_created
    ON integration_sync_logs(workspace_id, created_at DESC);
