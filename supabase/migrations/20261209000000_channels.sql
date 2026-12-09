-- Selling channels: sales from anywhere (Etsy, eBay, Facebook Marketplace, in person, the website),
-- where each piece is listed, and views/visits from each channel so traffic can be totalled by source.
-- Commissions paid through Stripe stay on specimens (they're counted as Website sales, never duplicated here).

create table if not exists public.sales (
  id               uuid primary key default gen_random_uuid(),
  specimen_id      uuid references public.specimens(id) on delete set null,
  item             text,                                   -- free text when it isn't a tracked piece
  channel          text not null check (channel in ('site','etsy','ebay','fb','instagram','in_person','other')),
  sold_on          date not null default current_date,
  price            numeric(10,2) not null default 0,       -- item price the buyer paid
  shipping_charged numeric(10,2) not null default 0,       -- shipping the buyer paid
  fees             numeric(10,2) not null default 0,       -- what the channel kept
  ship_cost        numeric(10,2) not null default 0,       -- what shipping cost you
  buyer            text,
  order_ref        text unique,                            -- channel order Nº; also stops a sync from double-counting
  note             text,
  source           text not null default 'manual',         -- manual | etsy_sync | ebay_sync
  created_at       timestamptz not null default now()
);
create index if not exists sales_sold_on on public.sales (sold_on desc);

create table if not exists public.listings (
  id          uuid primary key default gen_random_uuid(),
  specimen_id uuid not null references public.specimens(id) on delete cascade,
  channel     text not null check (channel in ('site','etsy','ebay','fb','instagram','in_person','other')),
  url         text,
  price       numeric(10,2),
  status      text not null default 'active' check (status in ('active','sold','removed')),
  listed_on   date not null default current_date,
  ext_id      text,                                        -- Etsy listing id / eBay item id, for syncing later
  created_at  timestamptz not null default now(),
  unique (specimen_id, channel)
);

create table if not exists public.channel_stats (
  id           uuid primary key default gen_random_uuid(),
  channel      text not null check (channel in ('site','etsy','ebay','fb','instagram','in_person','other')),
  period_start date not null,
  period_end   date not null,
  views        integer not null default 0,                 -- listing / shop views on that channel
  favorites    integer not null default 0,                 -- favorites, watchers, saves
  ref          text unique,                                -- sync key, so automatic imports don't double up
  source       text not null default 'manual',
  created_at   timestamptz not null default now()
);
create index if not exists channel_stats_period on public.channel_stats (period_end desc);

alter table public.lab_settings add column if not exists channel_fees jsonb;

do $$ declare t text; begin
  foreach t in array array['sales','listings','channel_stats'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lab admins" on public.%I', t);
    execute format('create policy "lab admins" on public.%I for all to authenticated using (public.is_lab_admin()) with check (public.is_lab_admin())', t);
  end loop;
end $$;
