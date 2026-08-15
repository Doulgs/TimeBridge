CREATE TABLE account_users (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    account_id VARCHAR(100) NOT NULL,
    user_id VARCHAR(100) NOT NULL,
    role VARCHAR(24) NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),
    CONSTRAINT ck_account_users_tenant_matches_account CHECK (tenant = account_id),
    CONSTRAINT uq_account_users_account_user UNIQUE (account_id, user_id),
    CONSTRAINT fk_account_users_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_account_users_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_account_users_account FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_account_users_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
