CREATE TABLE categories_link (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    category_id VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    created_by VARCHAR(100) NOT NULL,
    CONSTRAINT uq_categories_link_category_entity UNIQUE (category_id, entity_type, entity_id),
    CONSTRAINT fk_categories_link_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_categories_link_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_categories_link_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
    CONSTRAINT fk_categories_link_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX idx_categories_link_category ON categories_link(category_id);
CREATE INDEX idx_categories_link_entity ON categories_link(entity_type, entity_id);
