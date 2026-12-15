-- Email lists: "releases" (pieces going on sale) and "files" (new Last Seen Files).
-- Sign-ups come in through netlify/functions/subscribe.js; announcements go out from deploy-succeeded.js.
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  list text not null check (list in ('releases', 'files')),
  ref text,                                  -- where they signed up (a specimen Nº, 'shop', a File)
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  unique (email, list)
);
alter table public.subscribers enable row level security;
drop policy if exists "lab only" on public.subscribers;
create policy "lab only" on public.subscribers for all to authenticated
  using (public.is_lab_admin()) with check (public.is_lab_admin());

-- one row per thing already announced, so nothing is ever sent twice
create table if not exists public.announcements (
  key text primary key,                      -- 'piece:0002', 'file:3'
  sent_at timestamptz not null default now(),
  recipients int not null default 0
);
alter table public.announcements enable row level security;
drop policy if exists "lab only" on public.announcements;
create policy "lab only" on public.announcements for all to authenticated
  using (public.is_lab_admin()) with check (public.is_lab_admin());

-- everything live today counts as announced already (no surprise blast on the first deploy)
insert into public.announcements (key) values ('piece:0001'), ('piece:0002'), ('file:1'), ('file:2')
on conflict (key) do nothing;
