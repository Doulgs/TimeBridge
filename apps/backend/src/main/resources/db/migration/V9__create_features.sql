CREATE TABLE features (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100),
    tenant_owner VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    key VARCHAR(100) NOT NULL,
    name VARCHAR(160) NOT NULL,
    description VARCHAR(1000),
    value_type VARCHAR(24) NOT NULL CHECK (value_type IN ('BOOLEAN', 'NUMBER', 'TEXT')),
    CONSTRAINT uq_features_key UNIQUE (key),
    CONSTRAINT fk_features_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_features_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id)
);
