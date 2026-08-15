CREATE TABLE users (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100),
    tenant_owner VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    name VARCHAR(160) NOT NULL,
    email VARCHAR(320) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(2048),
    email_verified_at TIMESTAMPTZ,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('ACTIVE', 'PENDING', 'BLOCKED', 'DELETED')),
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT fk_users_tenant_owner
        FOREIGN KEY (tenant_owner) REFERENCES application_config(id)
);
