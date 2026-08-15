CREATE TABLE scheduled_work (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL,
    external_task_id VARCHAR(100),
    calendar_id VARCHAR(100),
    created_by_user_id VARCHAR(100) NOT NULL,
    title VARCHAR(1000) NOT NULL,
    planned_start_at TIMESTAMPTZ NOT NULL,
    planned_end_at TIMESTAMPTZ NOT NULL,
    google_event_id VARCHAR(255),
    status VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED'
        CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'FINISHED', 'SKIPPED', 'CANCELLED')),
    sync_status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (sync_status IN ('PENDING', 'SYNCED', 'FAILED')),
    CONSTRAINT ck_scheduled_work_time_range CHECK (planned_end_at > planned_start_at),
    CONSTRAINT fk_scheduled_work_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_scheduled_work_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_scheduled_work_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
    CONSTRAINT fk_scheduled_work_external_task FOREIGN KEY (external_task_id) REFERENCES external_tasks(id) ON DELETE SET NULL,
    CONSTRAINT fk_scheduled_work_calendar FOREIGN KEY (calendar_id) REFERENCES calendars(id) ON DELETE SET NULL,
    CONSTRAINT fk_scheduled_work_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX idx_scheduled_work_workspace_start ON scheduled_work(workspace_id, planned_start_at);
