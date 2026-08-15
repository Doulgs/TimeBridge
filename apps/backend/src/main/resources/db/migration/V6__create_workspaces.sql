CREATE TABLE workspaces (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    account_id VARCHAR(100) NOT NULL,
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    onboarding_completed_at TIMESTAMPTZ,
    CONSTRAINT ck_workspaces_tenant_matches_account CHECK (tenant = account_id),
    CONSTRAINT uq_workspaces_account_slug UNIQUE (account_id, slug),
    CONSTRAINT fk_workspaces_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_workspaces_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_workspaces_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);
