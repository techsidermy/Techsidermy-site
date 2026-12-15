-- Bench Access: the opt-in insiders group (the subscribers list 'notes').
-- Members get a number (Bench Access Nº 0001…), early windows on new pieces at the member price,
-- votes on what gets taken apart next, and member-only Salvage Yard pieces.
create sequence if not exists public.bench_member_seq start 1;
alter table public.subscribers add column if not exists member_no int unique;
create or replace function public.bench_member_no() returns trigger language plpgsql as $$
begin
  if new.list = 'notes' and new.member_no is null then new.member_no := nextval('public.bench_member_seq'); end if;
  return new;
end $$;
drop trigger if exists bench_member_no on public.subscribers;
create trigger bench_member_no before insert or update on public.subscribers for each row execute function public.bench_member_no();
update public.subscribers set member_no = nextval('public.bench_member_seq') where list = 'notes' and member_no is null;

-- polls in Bench Access emails: one vote per person per campaign (changing your mind overwrites it)
alter table public.campaigns add column if not exists poll jsonb;    -- { "q": "What should we take apart next?", "options": ["iPod Classic", …] }
create table if not exists public.votes (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  email text not null,
  option int not null,
  voted_at timestamptz not null default now(),
  primary key (campaign_id, email)
);
alter table public.votes enable row level security;
drop policy if exists "lab only" on public.votes;
create policy "lab only" on public.votes for all to authenticated using (public.is_lab_admin()) with check (public.is_lab_admin());
