/*
# Add atomic SkillSwap actions

1. Functions
- `skillswap_book_session`: Locks and validates a slot, checks credits, active-booking limit, overlap, self-booking, and writes the booking plus learner ledger entry atomically.
- `skillswap_cancel_session`: Validates ownership and status, applies the two-hour full-or-half refund rule, reopens the slot through the partial booking index, and writes the refund atomically.
- `skillswap_complete_session`: Validates mentor ownership and real start time, changes a booking to Completed, and credits the mentor exactly once.
- `skillswap_rate_session`: Validates a completed learner session and prevents duplicate ratings.

2. Security
- Functions run as invoker functions under the shared no-login RLS model.
- Execute is explicitly granted to anon and authenticated roles so the browser can use the public demo.
- No function accepts a wallet balance or mentor identity from the browser; both are derived from stored records.

3. Important notes
- Exceptions use human-readable messages for the UI's visible validation states.
- All credit-changing actions are atomic database transactions, so a failed validation cannot leave a partial booking or ledger entry.
*/

CREATE OR REPLACE FUNCTION public.skillswap_book_session(p_learner_id uuid, p_offer_id uuid, p_slot_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_booking_id uuid;
  v_mentor_id uuid;
  v_credit_cost integer;
  v_learner_balance integer;
  v_active_count integer;
  v_slot_start timestamptz;
  v_slot_end timestamptz;
BEGIN
  SELECT mentor_id, credit_cost
  INTO v_mentor_id, v_credit_cost
  FROM public.skillswap_offers
  WHERE id = p_offer_id;

  IF v_mentor_id IS NULL THEN
    RAISE EXCEPTION 'Booking blocked: offer not found.';
  END IF;

  IF v_mentor_id = p_learner_id THEN
    RAISE EXCEPTION 'Booking blocked: you cannot book your own offer.';
  END IF;

  SELECT starts_at, ends_at
  INTO v_slot_start, v_slot_end
  FROM public.skillswap_slots
  WHERE id = p_slot_id AND offer_id = p_offer_id
  FOR UPDATE;

  IF v_slot_start IS NULL THEN
    RAISE EXCEPTION 'Booking blocked: slot not found for this offer.';
  END IF;

  IF v_slot_start <= now() THEN
    RAISE EXCEPTION 'Booking blocked: this slot is in the past.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.skillswap_bookings WHERE slot_id = p_slot_id AND status = 'Booked') THEN
    RAISE EXCEPTION 'Booking blocked: slot unavailable.';
  END IF;

  SELECT 10 + COALESCE(SUM(amount), 0)
  INTO v_learner_balance
  FROM public.skillswap_ledger
  WHERE member_id = p_learner_id;

  IF v_learner_balance < v_credit_cost THEN
    RAISE EXCEPTION 'Booking blocked: not enough credits. You have % and need %.', v_learner_balance, v_credit_cost;
  END IF;

  SELECT COUNT(*)
  INTO v_active_count
  FROM public.skillswap_bookings
  WHERE learner_id = p_learner_id AND status = 'Booked';

  IF v_active_count >= 3 THEN
    RAISE EXCEPTION 'Booking blocked: booking limit reached. You can have up to 3 active bookings.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.skillswap_bookings b
    JOIN public.skillswap_slots s ON s.id = b.slot_id
    WHERE b.learner_id = p_learner_id
      AND b.status = 'Booked'
      AND s.starts_at < v_slot_end
      AND s.ends_at > v_slot_start
  ) THEN
    RAISE EXCEPTION 'Booking blocked: this session overlaps another booking.';
  END IF;

  INSERT INTO public.skillswap_bookings (offer_id, slot_id, learner_id, mentor_id, credit_cost)
  VALUES (p_offer_id, p_slot_id, p_learner_id, v_mentor_id, v_credit_cost)
  RETURNING id INTO v_booking_id;

  INSERT INTO public.skillswap_ledger (member_id, booking_id, entry_type, amount, description)
  VALUES (p_learner_id, v_booking_id, 'Booking', -v_credit_cost, 'Skill session booking');

  RETURN v_booking_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.skillswap_cancel_session(p_learner_id uuid, p_booking_id uuid)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
  v_credit_cost integer;
  v_slot_start timestamptz;
  v_refund integer;
  v_offer_title text;
BEGIN
  SELECT b.status, b.credit_cost, s.starts_at, o.title
  INTO v_status, v_credit_cost, v_slot_start, v_offer_title
  FROM public.skillswap_bookings b
  JOIN public.skillswap_slots s ON s.id = b.slot_id
  JOIN public.skillswap_offers o ON o.id = b.offer_id
  WHERE b.id = p_booking_id AND b.learner_id = p_learner_id
  FOR UPDATE;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Cancellation blocked: booking not found.';
  END IF;

  IF v_status <> 'Booked' THEN
    RAISE EXCEPTION 'Cancellation blocked: only Booked sessions can be cancelled.';
  END IF;

  IF v_slot_start - now() >= interval '2 hours' THEN
    v_refund := v_credit_cost;
  ELSE
    v_refund := floor(v_credit_cost / 2.0)::integer;
  END IF;

  UPDATE public.skillswap_bookings
  SET status = 'Cancelled', cancelled_at = now()
  WHERE id = p_booking_id;

  IF v_refund > 0 THEN
    INSERT INTO public.skillswap_ledger (member_id, booking_id, entry_type, amount, description)
    VALUES (p_learner_id, p_booking_id, 'Refund', v_refund, v_offer_title || ' cancellation refund');
  END IF;

  RETURN v_refund;
END;
$$;

CREATE OR REPLACE FUNCTION public.skillswap_complete_session(p_mentor_id uuid, p_booking_id uuid)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
  v_credit_cost integer;
  v_slot_start timestamptz;
  v_offer_title text;
BEGIN
  SELECT b.status, b.credit_cost, s.starts_at, o.title
  INTO v_status, v_credit_cost, v_slot_start, v_offer_title
  FROM public.skillswap_bookings b
  JOIN public.skillswap_slots s ON s.id = b.slot_id
  JOIN public.skillswap_offers o ON o.id = b.offer_id
  WHERE b.id = p_booking_id AND b.mentor_id = p_mentor_id
  FOR UPDATE;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Completion blocked: booking not found.';
  END IF;

  IF v_status <> 'Booked' THEN
    RAISE EXCEPTION 'Completion blocked: only Booked sessions can be completed.';
  END IF;

  IF v_slot_start > now() THEN
    RAISE EXCEPTION 'Completion blocked: the session has not started yet.';
  END IF;

  UPDATE public.skillswap_bookings
  SET status = 'Completed'
  WHERE id = p_booking_id;

  INSERT INTO public.skillswap_ledger (member_id, booking_id, entry_type, amount, description)
  VALUES (p_mentor_id, p_booking_id, 'Earning', v_credit_cost, v_offer_title || ' teaching earning');

  RETURN v_credit_cost;
END;
$$;

CREATE OR REPLACE FUNCTION public.skillswap_rate_session(p_learner_id uuid, p_booking_id uuid, p_rating integer)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_offer_id uuid;
  v_status text;
  v_rating_id uuid;
BEGIN
  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating blocked: choose a rating from 1 to 5.';
  END IF;

  SELECT offer_id, status
  INTO v_offer_id, v_status
  FROM public.skillswap_bookings
  WHERE id = p_booking_id AND learner_id = p_learner_id
  FOR UPDATE;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Rating blocked: booking not found.';
  END IF;

  IF v_status <> 'Completed' THEN
    RAISE EXCEPTION 'Rating blocked: only completed sessions can be rated.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.skillswap_ratings WHERE booking_id = p_booking_id) THEN
    RAISE EXCEPTION 'Rating blocked: this session has already been rated.';
  END IF;

  INSERT INTO public.skillswap_ratings (booking_id, offer_id, learner_id, rating)
  VALUES (p_booking_id, v_offer_id, p_learner_id, p_rating)
  RETURNING id INTO v_rating_id;

  RETURN v_rating_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.skillswap_book_session(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.skillswap_cancel_session(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.skillswap_complete_session(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.skillswap_rate_session(uuid, uuid, integer) TO anon, authenticated;
