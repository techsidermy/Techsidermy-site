-- Requests (Dec 2026): a client names a device they don't have; the lab finds one, frames it.
-- kind 'request'. Stage flow:
--   requested (reviewing, nothing charged) → quoted (lab accepted, pay link sent, 7 days)
--   → awaiting_device (paid; for a request this means "sourcing") → received → … → shipped · declined · cancelled
-- price = commission + device_price + return shipping (everything the client pays).
-- device_cost (already exists) stays what the lab actually paid for the device; internal only.
-- Safe to re-run.

alter table public.specimens drop constraint if exists specimens_kind_check;
alter table public.specimens add constraint specimens_kind_check check (kind in ('commission','archive','series','request'));

alter table public.specimens drop constraint if exists specimens_stage_check;
alter table public.specimens add constraint specimens_stage_check check (stage in (
  'requested','quoted','submitted','accepted','awaiting_device','received','dissection',
  'plate_ordered','mounting','framed','shipped','complete','declined','cancelled'));

alter table public.specimens add column if not exists device_price numeric(10,2);   -- device line on the quote (client-facing)
alter table public.specimens add column if not exists budget text;                  -- the client's device budget, as picked
alter table public.specimens add column if not exists quoted_on date;
alter table public.specimens add column if not exists quote_expires date;
alter table public.specimens add column if not exists quote_note text;              -- shown to the client in the quote email
alter table public.specimens add column if not exists quote_reminded_on date;

-- Clients see their requests on /status too: under review, quoted (with Pay), declined stays hidden.
drop function if exists public.my_specimens();
create function public.my_specimens()
returns table (id uuid, num text, device text, frame_size text, stage text, price numeric, paid numeric,
               refunded numeric, pay_url text, submitted_on date, accepted_on date, received_on date,
               shipped_on date, due_on date, tracking text, kind text, device_price numeric, quote_expires date)
language sql stable security definer set search_path = public as $$
  select s.id, s.num, s.device, s.frame_size, s.stage, s.price, s.paid,
         s.refunded, s.pay_url, s.submitted_on, s.accepted_on, s.received_on,
         s.shipped_on, s.due_on, s.tracking, s.kind, s.device_price, s.quote_expires
  from public.specimens s
  where lower(s.customer_email) = lower(auth.jwt() ->> 'email') and s.stage <> 'declined'
  order by s.created_at desc;
$$;
revoke all on function public.my_specimens() from public, anon;
grant execute on function public.my_specimens() to authenticated;
