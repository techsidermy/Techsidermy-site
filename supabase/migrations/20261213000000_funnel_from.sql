-- Analytics funnels count from this moment (Reset funnels on the Analytics page). Null = the whole selected window.
alter table lab_settings add column if not exists funnel_from timestamptz;
