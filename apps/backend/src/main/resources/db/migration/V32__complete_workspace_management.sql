ALTER TABLE tags
    ADD COLUMN description VARCHAR(1000),
    ADD COLUMN status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'));

ALTER TABLE categories
    ADD COLUMN status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'));

ALTER TABLE users
    ADD COLUMN theme VARCHAR(24) NOT NULL DEFAULT 'SYSTEM'
        CHECK (theme IN ('LIGHT', 'DARK', 'SYSTEM')),
    ADD COLUMN notifications_enabled BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE scheduled_work
    ADD COLUMN notes TEXT;

CREATE TABLE scheduled_work_attendees (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    scheduled_work_id VARCHAR(100) NOT NULL REFERENCES scheduled_work(id) ON DELETE CASCADE,
    user_id VARCHAR(100) REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(320),
    display_name VARCHAR(160),
    attendee_type VARCHAR(24) NOT NULL CHECK (attendee_type IN ('MEMBER', 'GUEST')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_scheduled_work_attendee_identity CHECK (user_id IS NOT NULL OR email IS NOT NULL)
);

CREATE UNIQUE INDEX uq_scheduled_work_attendee_user
    ON scheduled_work_attendees(scheduled_work_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX uq_scheduled_work_attendee_email
    ON scheduled_work_attendees(scheduled_work_id, lower(email)) WHERE email IS NOT NULL;

ALTER TABLE workspace_automations
    ADD COLUMN description VARCHAR(1000),
    ADD COLUMN trigger_type VARCHAR(80) NOT NULL DEFAULT 'EVENT_CREATED';

CREATE TABLE automation_conditions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    automation_id VARCHAR(100) NOT NULL REFERENCES workspace_automations(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 0,
    condition_type VARCHAR(80) NOT NULL,
    operator VARCHAR(40) NOT NULL,
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE automation_actions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    automation_id VARCHAR(100) NOT NULL REFERENCES workspace_automations(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 0,
    action_type VARCHAR(80) NOT NULL,
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_automation_conditions_automation ON automation_conditions(automation_id, position);
CREATE INDEX idx_automation_actions_automation ON automation_actions(automation_id, position);
