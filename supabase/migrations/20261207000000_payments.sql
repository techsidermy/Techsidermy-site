-- Pay at submission (Dec 2026)
-- The approval step is gone: a client submits, pays through Stripe Checkout right away,
-- then ships the device. Stage flow for commissions:
--   submitted (unpaid) → awaiting_device (paid) → received → dissection → plate_ordered
--   → mounting → framed → shipped → complete         · cancelled (refunded) at any point
-- 'accepted' and 'declined' stay valid for older rows.
-- Safe to re-run.

alter table public.specimens drop constraint if exists specimens_stage_check;
alter table public.specimens add constraint specimens_stage_check check (stage in (
  'submitted','accepted','awaiting_device','received','dissection',
  'plate_ordered','mounting','framed','shipped','complete','declined','cancelled'));

alter table public.specimens add column if not exists stripe_session text;          -- latest Checkout Session id
alter table public.specimens add column if not exists stripe_payment_intent text;   -- every payment for this piece, comma separated
alter table public.specimens add column if not exists pay_url text;                 -- open Checkout link (unpaid, or a size-change balance)
alter table public.specimens add column if not exists refunded numeric(10,2) not null default 0;
alter table public.specimens add column if not exists ship_to text;                 -- return address collected at checkout (lab only)
alter table public.specimens add column if not exists reminder_sent_on date;        -- automatic "ship your device" reminder
alter table public.specimens add column if not exists cancelled_on date;
alter table public.specimens add column if not exists cancel_reason text;           -- shown to the client in the cancellation email

-- Clients see their cancelled pieces too (with the refund, and can still message the lab),
-- and can finish an unpaid checkout. owns_specimen() is unchanged.
drop function if exists public.my_specimens();
create function public.my_specimens()
returns table (id uuid, num text, device text, frame_size text, stage text, price numeric, paid numeric,
               refunded numeric, pay_url text, submitted_on date, accepted_on date, received_on date,
               shipped_on date, due_on date, tracking text)
language sql stable security definer set search_path = public as $$
  select s.id, s.num, s.device, s.frame_size, s.stage, s.price, s.paid,
         s.refunded, s.pay_url, s.submitted_on, s.accepted_on, s.received_on,
         s.shipped_on, s.due_on, s.tracking
  from public.specimens s
  where lower(s.customer_email) = lower(auth.jwt() ->> 'email') and s.stage <> 'declined'
  order by s.created_at desc;
$$;
revoke all on function public.my_specimens() from public, anon;
grant execute on function public.my_specimens() to authenticated;

create index if not exists specimens_pi on public.specimens (stripe_payment_intent);
