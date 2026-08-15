CREATE TABLE time_entries (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL,
    user_id VARCHAR(100) NOT NULL,
    external_task_id VARCHAR(100),
    scheduled_work_id VARCHAR(100),
    timer_session_id VARCHAR(100),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ NOT NULL,
    duration_seconds BIGINT NOT NULL CHECK (duration_seconds >= 0),
    description VARCHAR(4000),
    source VARCHAR(24) NOT NULL CHECK (source IN ('TIMER', 'CALENDAR', 'MANUAL')),
    sync_status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
    external_time_entry_id VARCHAR(255),
    synced_at TIMESTAMPTZ,
    last_sync_error VARCHAR(4000),
    CONSTRAINT ck_time_entries_range CHECK (ended_at >= started_at),
    CONSTRAINT fk_time_entries_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_time_entries_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_time_entries_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
    CONSTRAINT fk_time_entries_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_time_entries_external_task FOREIGN KEY (external_task_id) REFERENCES external_tasks(id) ON DELETE SET NULL,
    CONSTRAINT fk_time_entries_scheduled_work FOREIGN KEY (scheduled_work_id) REFERENCES scheduled_work(id) ON DELETE SET NULL,
    CONSTRAINT fk_time_entries_timer_session FOREIGN KEY (timer_session_id) REFERENCES timer_sessions(id) ON DELETE SET NULL
);

CREATE INDEX idx_time_entries_workspace_user_start ON time_entries(workspace_id, user_id, started_at DESC);
CREATE UNIQUE INDEX uq_time_entries_external_id
    ON time_entries(external_time_entry_id) WHERE external_time_entry_id IS NOT NULL;
