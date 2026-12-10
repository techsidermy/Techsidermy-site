-- Shop checkout (netlify/functions/shop.js): one row per checkout started for a one-of-one piece.
-- A pending row holds the piece while its Stripe session is open (30 min) so it can't sell twice;
-- the Stripe webhook marks it paid, which is what shows the piece as Sold on the site right away.
create table if not exists public.shop_orders (
  id          uuid primary key default gen_random_uuid(),
  num         text not null,
  session_id  text not null unique,
  status      text not null default 'pending' check (status in ('pending','paid','expired','refunded')),
  amount      numeric(10,2),
  email       text,
  expires_at  timestamptz not null,
  paid_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists shop_orders_num on public.shop_orders (num, status);
alter table public.shop_orders enable row level security;
drop policy if exists "lab admins" on public.shop_orders;
create policy "lab admins" on public.shop_orders for all to authenticated using (public.is_lab_admin()) with check (public.is_lab_admin());
