CREATE TABLE timer_sessions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL,
    user_id VARCHAR(100) NOT NULL,
    scheduled_work_id VARCHAR(100),
    external_task_id VARCHAR(100),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    paused_at TIMESTAMPTZ,
    paused_duration_seconds BIGINT NOT NULL DEFAULT 0 CHECK (paused_duration_seconds >= 0),
    status VARCHAR(24) NOT NULL CHECK (status IN ('RUNNING', 'PAUSED', 'FINISHED', 'CANCELLED')),
    CONSTRAINT ck_timer_sessions_end_after_start CHECK (ended_at IS NULL OR ended_at >= started_at),
    CONSTRAINT fk_timer_sessions_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_timer_sessions_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_timer_sessions_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
    CONSTRAINT fk_timer_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_timer_sessions_scheduled_work FOREIGN KEY (scheduled_work_id) REFERENCES scheduled_work(id) ON DELETE SET NULL,
    CONSTRAINT fk_timer_sessions_external_task FOREIGN KEY (external_task_id) REFERENCES external_tasks(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX uq_timer_sessions_running_per_user_workspace
    ON timer_sessions(workspace_id, user_id) WHERE status = 'RUNNING';
