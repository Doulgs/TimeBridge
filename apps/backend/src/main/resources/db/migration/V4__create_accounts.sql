CREATE TABLE accounts (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    CONSTRAINT ck_accounts_tenant_matches_id CHECK (tenant = id),
    CONSTRAINT uq_accounts_tenant_owner_slug UNIQUE (tenant_owner, slug),
    CONSTRAINT fk_accounts_tenant_owner
        FOREIGN KEY (tenant_owner) REFERENCES application_config(id)
);

ALTER TABLE application_config
    ADD CONSTRAINT fk_application_config_tenant
    FOREIGN KEY (tenant) REFERENCES accounts(id);
