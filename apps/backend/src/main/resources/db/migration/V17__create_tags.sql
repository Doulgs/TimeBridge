CREATE TABLE tags (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    account_id VARCHAR(100) NOT NULL,
    workspace_id VARCHAR(100) NOT NULL,
    name VARCHAR(120) NOT NULL,
    color VARCHAR(32),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT ck_tags_tenant_matches_account CHECK (tenant = account_id),
    CONSTRAINT fk_tags_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_tags_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_tags_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_tags_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT,
    CONSTRAINT fk_tags_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_tags_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uq_tags_workspace_name_active
    ON tags(workspace_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_tags_scope ON tags(tenant_owner, tenant, workspace_id);
CREATE INDEX idx_tags_workspace_deleted ON tags(workspace_id, deleted_at);
