/*
# Reopen cancelled SkillSwap slots

1. Booking behavior
- A slot may have many historical bookings over time.
- Only one booking with status `Booked` may exist for a slot at once.
- Cancelled and completed booking history remains available for wallet and review records.

2. Security
- Existing RLS, grants, and shared no-login policies remain unchanged.

3. Important notes
- The previous table-level unique constraint is replaced by a partial unique index.
- No rows are deleted and no user data is changed.
*/

ALTER TABLE public.skillswap_bookings DROP CONSTRAINT IF EXISTS skillswap_bookings_slot_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS skillswap_one_active_booking_per_slot_idx
  ON public.skillswap_bookings(slot_id)
  WHERE status = 'Booked';
