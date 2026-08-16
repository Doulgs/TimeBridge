ALTER TABLE users ADD COLUMN daily_work_minutes INTEGER NOT NULL DEFAULT 480
    CHECK (daily_work_minutes BETWEEN 60 AND 1440);

ALTER TABLE scheduled_work
    ADD COLUMN description TEXT,
    ADD COLUMN all_day BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN task_reference VARCHAR(2048),
    ADD COLUMN task_reference_type VARCHAR(24),
    ADD COLUMN category_id VARCHAR(100),
    ADD COLUMN external_updated_at TIMESTAMPTZ,
    ADD COLUMN deleted_at TIMESTAMPTZ,
    ADD CONSTRAINT fk_scheduled_work_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    ADD CONSTRAINT ck_scheduled_work_reference_type CHECK (task_reference_type IS NULL OR task_reference_type IN ('ALPHANUMERIC', 'NUMERIC', 'URL', 'OTHER'));

CREATE UNIQUE INDEX uq_scheduled_work_google_event
    ON scheduled_work(workspace_id, google_event_id) WHERE google_event_id IS NOT NULL;

CREATE TABLE work_tasks (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL REFERENCES accounts(id),
    tenant_owner VARCHAR(100) NOT NULL REFERENCES application_config(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    created_by_user_id VARCHAR(100) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assignee_user_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
    category_id VARCHAR(100) REFERENCES categories(id) ON DELETE SET NULL,
    identifier VARCHAR(160),
    title VARCHAR(1000) NOT NULL,
    description TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED')),
    due_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    CONSTRAINT uq_work_tasks_workspace_identifier UNIQUE (workspace_id, identifier)
);
CREATE INDEX idx_work_tasks_workspace_status ON work_tasks(workspace_id, status, due_at);

CREATE TABLE scheduled_work_tasks (
    scheduled_work_id VARCHAR(100) NOT NULL REFERENCES scheduled_work(id) ON DELETE CASCADE,
    work_task_id VARCHAR(100) NOT NULL REFERENCES work_tasks(id) ON DELETE CASCADE,
    PRIMARY KEY (scheduled_work_id, work_task_id)
);

CREATE TABLE workspace_automations (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL REFERENCES accounts(id),
    tenant_owner VARCHAR(100) NOT NULL REFERENCES application_config(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    workspace_id VARCHAR(100) NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT true,
    definition JSONB NOT NULL,
    created_by_user_id VARCHAR(100) NOT NULL REFERENCES users(id) ON DELETE RESTRICT
);
CREATE INDEX idx_workspace_automations_workspace_enabled ON workspace_automations(workspace_id, enabled);
