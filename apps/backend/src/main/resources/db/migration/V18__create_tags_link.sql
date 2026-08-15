CREATE TABLE tags_link (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    tag_id VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    created_by VARCHAR(100) NOT NULL,
    CONSTRAINT uq_tags_link_tag_entity UNIQUE (tag_id, entity_type, entity_id),
    CONSTRAINT fk_tags_link_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_tags_link_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_tags_link_tag FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE,
    CONSTRAINT fk_tags_link_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX idx_tags_link_tag ON tags_link(tag_id);
CREATE INDEX idx_tags_link_entity ON tags_link(entity_type, entity_id);
