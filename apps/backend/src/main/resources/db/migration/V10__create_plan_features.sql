CREATE TABLE plan_features (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100),
    tenant_owner VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    plan_id VARCHAR(100) NOT NULL,
    feature_id VARCHAR(100) NOT NULL,
    boolean_value BOOLEAN,
    number_value INTEGER,
    text_value VARCHAR(1000),
    CONSTRAINT uq_plan_features_plan_feature UNIQUE (plan_id, feature_id),
    CONSTRAINT ck_plan_feature_single_value CHECK (num_nonnulls(boolean_value, number_value, text_value) = 1),
    CONSTRAINT fk_plan_features_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_plan_features_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_plan_features_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
    CONSTRAINT fk_plan_features_feature FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE RESTRICT
);
