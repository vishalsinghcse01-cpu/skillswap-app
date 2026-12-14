/*
# Seed demonstrable SkillSwap sessions

1. Demo records
- Adds two past slots on the Spanish conversation offer.
- Adds one five-hours-old booking for Maya and one one-hours-old booking for Noah.
- Adds the matching booking ledger deductions so wallet math remains correct.

2. Purpose
- Gives the no-login assessment demo an immediately actionable full-refund cancellation, 50% cancellation, mentor completion, and rating path without waiting for a future slot to start.

3. Safety
- Inserts are idempotent by stable ids.
- No existing marketplace, booking, wallet, or rating rows are deleted or overwritten.
*/

INSERT INTO public.skillswap_slots (id, offer_id, starts_at, ends_at) VALUES
  ('30000000-0000-4000-8000-000000000037', '20000000-0000-4000-8000-000000000004', now() - interval '5 hours', now() - interval '4 hours 30 minutes'),
  ('30000000-0000-4000-8000-000000000038', '20000000-0000-4000-8000-000000000004', now() - interval '1 hour', now() - interval '30 minutes')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.skillswap_bookings (id, offer_id, slot_id, learner_id, mentor_id, credit_cost, status) VALUES
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000037', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 2, 'Booked'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000038', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', 3, 'Booked')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.skillswap_ledger (id, member_id, booking_id, entry_type, amount, description) VALUES
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'Booking', -2, 'Spanish conversation lab booking'),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000002', 'Booking', -3, 'Spanish conversation lab booking')
ON CONFLICT (id) DO NOTHING;
