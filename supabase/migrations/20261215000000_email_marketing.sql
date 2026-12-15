-- Email marketing: a third list (Lab notes), activity for re-engagement, a send log for automations,
-- composed campaigns, abandoned-checkout recovery, and the mailing address marketing emails must carry.
alter table public.subscribers drop constraint if exists subscribers_list_check;
alter table public.subscribers add constraint subscribers_list_check check (list in ('releases', 'files', 'notes', 'owners'));   -- owners: only ever an opt-out row
alter table public.subscribers add column if not exists last_active timestamptz;

-- one row per automated email sent to a person (welcome steps, delivery follow-ups, re-engagement…)
create table if not exists public.email_log (
  id bigserial primary key,
  email text not null,
  kind text not null,                 -- welcome1 · welcome2 · welcome3 · deliv1 · deliv2 · reengage · recover
  ref text not null default '',       -- specimen id, checkout session…
  sent_at timestamptz not null default now(),
  unique (email, kind, ref)
);
alter table public.email_log enable row level security;
drop policy if exists "lab only" on public.email_log;
create policy "lab only" on public.email_log for all to authenticated using (public.is_lab_admin()) with check (public.is_lab_admin());

-- emails written in the command center (Lab notes, owners circle, one-offs)
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  audience text not null,
  subject text not null,
  preheader text, title text, body text, image text, cta_label text, cta_url text,
  sent_at timestamptz, recipients int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.campaigns enable row level security;
drop policy if exists "lab only" on public.campaigns;
create policy "lab only" on public.campaigns for all to authenticated using (public.is_lab_admin()) with check (public.is_lab_admin());

alter table public.shop_orders add column if not exists recovered_at timestamptz;
alter table public.lab_settings add column if not exists mail_address text;
