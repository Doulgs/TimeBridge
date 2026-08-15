INSERT INTO plan_features (plan_id, feature_id, number_value)
SELECT p.id, f.id,
    CASE f.key
        WHEN 'MAX_CALENDARS' THEN 1
        WHEN 'MAX_MEMBERS' THEN 1
        WHEN 'MAX_INTEGRATIONS' THEN 2
    END
FROM plans p
JOIN features f ON f.key IN ('MAX_CALENDARS', 'MAX_MEMBERS', 'MAX_INTEGRATIONS')
WHERE p.code = 'FREE';

INSERT INTO plan_features (plan_id, feature_id, boolean_value)
SELECT p.id, f.id,
    CASE f.key
        WHEN 'GOOGLE_CALENDAR' THEN true
        WHEN 'CLICKUP_INTEGRATION' THEN true
        WHEN 'DESKTOP_NOTIFICATIONS' THEN true
        WHEN 'GLOBAL_SHORTCUTS' THEN false
        WHEN 'AUTO_TIME_TRACKING' THEN false
        WHEN 'DAILY_REVIEW' THEN true
        WHEN 'ADVANCED_REPORTS' THEN false
    END
FROM plans p
JOIN features f ON f.key IN (
    'GOOGLE_CALENDAR', 'CLICKUP_INTEGRATION', 'DESKTOP_NOTIFICATIONS',
    'GLOBAL_SHORTCUTS', 'AUTO_TIME_TRACKING', 'DAILY_REVIEW', 'ADVANCED_REPORTS'
)
WHERE p.code = 'FREE';
