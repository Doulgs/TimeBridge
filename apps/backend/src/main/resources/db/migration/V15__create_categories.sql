CREATE TABLE categories (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    account_id VARCHAR(100) NOT NULL,
    workspace_id VARCHAR(100) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(1000),
    color VARCHAR(32),
    icon VARCHAR(80),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT ck_categories_tenant_matches_account CHECK (tenant = account_id),
    CONSTRAINT fk_categories_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_categories_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_categories_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_categories_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT,
    CONSTRAINT fk_categories_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_categories_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uq_categories_workspace_name_active
    ON categories(workspace_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_categories_scope ON categories(tenant_owner, tenant, workspace_id);
CREATE INDEX idx_categories_workspace_deleted ON categories(workspace_id, deleted_at);
