-- ==========================================================================
-- TECHSIDERMY LAB: content calendar (Blog + weekly tasks)
-- blog_posts: one row per Last Seen File (post + reel), planned 3 months out.
-- lab_tasks:  anything else you want on the weekly calendar.
-- Workflow steps are worked out from publish_on, so nothing has to be
-- scheduled by hand: research -14d, script -10d, record -7d, edit -5d,
-- build -3d, publish on the day. Lab admins only, like every other table.
-- ==========================================================================

create table if not exists public.blog_posts (
  id          uuid primary key default gen_random_uuid(),
  file_no     int,                          -- Last Seen File number, e.g. 2
  title       text not null,                -- working headline
  device      text,                         -- "Sony Mavica MVC-FD5"
  status      text not null default 'idea' check (status in (
                'idea','research','script','record','edit','build','publish','published')),
  publish_on  date,                         -- post + reel go out this day
  slug        text,                         -- last-seen-sony-mavica
  keywords    text,                         -- searches the post is aimed at
  angle       text,                         -- the hook / one-line pitch
  research    text,                         -- sources and notes
  archive_num text,                         -- Archive tie-in, e.g. 0004
  reel_url    text,
  post_url    text,
  internal    text,                         -- private notes
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists blog_posts_publish on public.blog_posts (publish_on);

create table if not exists public.lab_tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  due_on      date not null default current_date,
  kind        text not null default 'task' check (kind in ('task','content','bench','admin','social')),
  done        boolean not null default false,
  post_id     uuid references public.blog_posts(id) on delete cascade,
  specimen_id uuid references public.specimens(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists lab_tasks_due on public.lab_tasks (due_on);

drop trigger if exists blog_posts_touch on public.blog_posts;
create trigger blog_posts_touch before update on public.blog_posts for each row execute function public.touch_updated_at();

alter table public.blog_posts enable row level security;
alter table public.lab_tasks  enable row level security;
drop policy if exists "lab only" on public.blog_posts;
create policy "lab only" on public.blog_posts for all to authenticated
  using (public.is_lab_admin()) with check (public.is_lab_admin());
drop policy if exists "lab only" on public.lab_tasks;
create policy "lab only" on public.lab_tasks for all to authenticated
  using (public.is_lab_admin()) with check (public.is_lab_admin());
