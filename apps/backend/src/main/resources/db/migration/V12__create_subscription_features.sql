CREATE TABLE subscription_features (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    tenant VARCHAR(100) NOT NULL,
    tenant_owner VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    subscription_id VARCHAR(100) NOT NULL,
    feature_id VARCHAR(100) NOT NULL,
    source VARCHAR(24) NOT NULL CHECK (source IN ('PLAN', 'OVERRIDE', 'PROMOTION', 'ADMIN')),
    boolean_value BOOLEAN,
    number_value INTEGER,
    text_value VARCHAR(1000),
    CONSTRAINT uq_subscription_features_subscription_feature UNIQUE (subscription_id, feature_id),
    CONSTRAINT ck_subscription_feature_single_value CHECK (num_nonnulls(boolean_value, number_value, text_value) = 1),
    CONSTRAINT fk_subscription_features_tenant FOREIGN KEY (tenant) REFERENCES accounts(id),
    CONSTRAINT fk_subscription_features_tenant_owner FOREIGN KEY (tenant_owner) REFERENCES application_config(id),
    CONSTRAINT fk_subscription_features_subscription FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
    CONSTRAINT fk_subscription_features_feature FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE RESTRICT
);
