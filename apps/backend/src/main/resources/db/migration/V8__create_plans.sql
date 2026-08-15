CREATE TABLE plans (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100),
    tenant_owner VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    code VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(1000),
    active BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT uq_plans_code UNIQUE (code),
    CONSTRAINT fk_plans_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_plans_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id)
);
