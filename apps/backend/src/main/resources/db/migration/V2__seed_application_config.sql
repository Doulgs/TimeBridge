INSERT INTO application_config (
    id, system_name, display_name, slug, description,
    "primary", primary_dark, secondary, secondary_dark, accent,
    default_locale, default_timezone, default_currency,
    multi_tenant_enabled, whitelabel_enabled, allow_tenant_customization,
    signup_enabled, billing_enabled, maintenance_mode, default_plan_code
) VALUES (
    'TimeBridge', 'TimeBridge', 'TimeBridge', 'timebridge',
    'Calendar-first time tracking integrado ao ClickUp e Google Calendar.',
    '#6366F1', '#4338CA', '#64748B', '#334155', '#22C55E',
    'pt-BR', 'America/Sao_Paulo', 'BRL',
    true, false, false, true, false, false, 'FREE'
);
