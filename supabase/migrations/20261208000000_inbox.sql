-- Lab inbox: everything that needs a reply, in one place for the command center and Bench mode.
--   email : copies of mail to techsidermy@gmail.com (Gmail forwards a copy → Resend inbound → inbound-email.js)
--   form  : a new commission form submission (submission-created.js)
-- Client chat messages stay in specimen_messages (their own `seen` flag); the lab reads both.
-- Only sender, subject and a short preview are stored, never full email bodies or attachments.
create table if not exists public.lab_inbox (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('email', 'form')),
  sender       text,
  sender_name  text,
  subject      text,
  preview      text,
  specimen_id  uuid references public.specimens(id) on delete set null,
  ref          text unique,                       -- provider id, so a retried webhook can't double-insert
  seen         boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists lab_inbox_unseen on public.lab_inbox (seen, created_at desc);
alter table public.lab_inbox enable row level security;
drop policy if exists "lab admins" on public.lab_inbox;
create policy "lab admins" on public.lab_inbox for all to authenticated
  using (public.is_lab_admin()) with check (public.is_lab_admin());
