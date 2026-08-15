CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE application_config (
    id VARCHAR(100) PRIMARY KEY,
    tenant VARCHAR(100),
    tenant_owner VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    system_name VARCHAR(150) NOT NULL,
    display_name VARCHAR(150) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    description TEXT,
    "primary" VARCHAR(32) NOT NULL,
    primary_dark VARCHAR(32) NOT NULL,
    secondary VARCHAR(32) NOT NULL,
    secondary_dark VARCHAR(32) NOT NULL,
    accent VARCHAR(32),
    logo VARCHAR(500),
    logo_dark VARCHAR(500),
    favicon VARCHAR(500),
    default_locale VARCHAR(20) NOT NULL DEFAULT 'pt-BR',
    default_timezone VARCHAR(80) NOT NULL DEFAULT 'America/Sao_Paulo',
    default_currency VARCHAR(3) NOT NULL DEFAULT 'BRL',
    website_url VARCHAR(500),
    support_url VARCHAR(500),
    support_email VARCHAR(255),
    terms_url VARCHAR(500),
    privacy_url VARCHAR(500),
    email_from_name VARCHAR(150),
    email_from_address VARCHAR(255),
    custom_domain VARCHAR(255),
    multi_tenant_enabled BOOLEAN NOT NULL DEFAULT true,
    whitelabel_enabled BOOLEAN NOT NULL DEFAULT false,
    allow_tenant_customization BOOLEAN NOT NULL DEFAULT false,
    signup_enabled BOOLEAN NOT NULL DEFAULT true,
    billing_enabled BOOLEAN NOT NULL DEFAULT false,
    maintenance_mode BOOLEAN NOT NULL DEFAULT false,
    default_plan_code VARCHAR(80) NOT NULL DEFAULT 'FREE',
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT uq_application_config_slug UNIQUE (slug),
    CONSTRAINT fk_application_config_tenant_owner
        FOREIGN KEY (tenant_owner) REFERENCES application_config(id)
);

CREATE UNIQUE INDEX uq_application_config_custom_domain
    ON application_config (lower(custom_domain))
    WHERE custom_domain IS NOT NULL;
