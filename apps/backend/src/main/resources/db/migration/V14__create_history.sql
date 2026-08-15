CREATE TABLE history (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100),
    tenant_owner VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    account_id VARCHAR(100),
    workspace_id VARCHAR(100),
    user_id VARCHAR(100),
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(80) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address INET,
    user_agent VARCHAR(1000),
    CONSTRAINT ck_history_tenant_matches_account CHECK (account_id IS NULL OR tenant = account_id),
    CONSTRAINT fk_history_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_history_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_history_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_history_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT,
    CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX idx_history_scope_created_at ON history(tenant_owner, tenant, workspace_id, created_at DESC);
CREATE INDEX idx_history_entity ON history(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_history_user ON history(user_id, created_at DESC);
