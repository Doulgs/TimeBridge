CREATE TABLE oauth_states (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    state_hash CHAR(64) NOT NULL,
    provider VARCHAR(24) NOT NULL CHECK (provider IN ('GOOGLE', 'CLICKUP')),
    user_id VARCHAR(100) NOT NULL,
    workspace_id VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    CONSTRAINT uq_oauth_states_hash UNIQUE (state_hash),
    CONSTRAINT fk_oauth_states_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_oauth_states_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_oauth_states_active ON oauth_states(expires_at) WHERE consumed_at IS NULL;
