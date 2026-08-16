ALTER TABLE users
    ADD COLUMN google_subject VARCHAR(255);

CREATE UNIQUE INDEX uq_users_google_subject
    ON users (google_subject)
    WHERE google_subject IS NOT NULL;

CREATE TABLE auth_oauth_states (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    state_hash CHAR(64) NOT NULL,
    provider VARCHAR(24) NOT NULL CHECK (provider IN ('GOOGLE')),
    client_type VARCHAR(16) NOT NULL CHECK (client_type IN ('WEB', 'DESKTOP')),
    user_id VARCHAR(100),
    exchange_code_hash CHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    oauth_completed_at TIMESTAMPTZ,
    exchange_code_expires_at TIMESTAMPTZ,
    exchanged_at TIMESTAMPTZ,
    CONSTRAINT uq_auth_oauth_states_state_hash UNIQUE (state_hash),
    CONSTRAINT uq_auth_oauth_states_exchange_code_hash UNIQUE (exchange_code_hash),
    CONSTRAINT fk_auth_oauth_states_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_auth_oauth_states_pending
    ON auth_oauth_states (expires_at)
    WHERE oauth_completed_at IS NULL;

CREATE INDEX idx_auth_oauth_states_exchange
    ON auth_oauth_states (exchange_code_expires_at)
    WHERE exchanged_at IS NULL AND exchange_code_hash IS NOT NULL;
