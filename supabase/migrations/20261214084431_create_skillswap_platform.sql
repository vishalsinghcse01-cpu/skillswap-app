/*
# Create the shared SkillSwap platform

1. New tables
- `skillswap_members`: Fictional demo members with names and starting-credit metadata.
- `skillswap_offers`: Skill listings owned by a mentor, including category, level, duration, and credit price.
- `skillswap_slots`: One-to-one bookable time windows for each offer.
- `skillswap_bookings`: Learner reservations with immutable credit cost and lifecycle status.
- `skillswap_ledger`: Every credit movement for booking, refund, and mentor earning.
- `skillswap_ratings`: One review per completed learner booking.

2. Data integrity
- Booking statuses, skill levels, durations, prices, and ratings use database checks.
- Each slot can have at most one booking.
- Each completed booking can produce at most one rating.
- Foreign keys preserve the relationship between members, offers, slots, bookings, ledger rows, and ratings.

3. Seed data
- Adds four fictional demo members and twelve starter offers.
- Adds multiple future slots across the next seven days for every starter offer.
- Seed inserts are safe to rerun and do not overwrite user activity.

4. Security
- RLS is enabled on every table.
- This is an intentionally shared, no-login assessment demo, so anon and authenticated roles receive CRUD access under four explicit policies per table.
- Grants are limited to the operations used by the browser application.

5. Important notes
- Wallet balances are derived from 10 starting credits plus the member's ledger entries, keeping the ledger as the source of truth.
- The client is responsible for presenting the demo member switcher; the database intentionally does not use auth ownership columns because the brief requires no sign-in.
*/

CREATE TABLE IF NOT EXISTS public.skillswap_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  initials text NOT NULL,
  role text NOT NULL,
  starting_credits integer NOT NULL DEFAULT 10 CHECK (starting_credits = 10),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skillswap_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid NOT NULL REFERENCES public.skillswap_members(id) ON DELETE RESTRICT,
  title text NOT NULL,
  category text NOT NULL,
  level text NOT NULL CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
  duration_minutes integer NOT NULL CHECK (duration_minutes IN (30, 60)),
  credit_cost integer NOT NULL CHECK (credit_cost BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skillswap_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.skillswap_offers(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (offer_id, starts_at),
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.skillswap_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.skillswap_offers(id) ON DELETE RESTRICT,
  slot_id uuid NOT NULL UNIQUE REFERENCES public.skillswap_slots(id) ON DELETE RESTRICT,
  learner_id uuid NOT NULL REFERENCES public.skillswap_members(id) ON DELETE RESTRICT,
  mentor_id uuid NOT NULL REFERENCES public.skillswap_members(id) ON DELETE RESTRICT,
  credit_cost integer NOT NULL CHECK (credit_cost BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'Booked' CHECK (status IN ('Booked', 'Completed', 'Cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.skillswap_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.skillswap_members(id) ON DELETE RESTRICT,
  booking_id uuid REFERENCES public.skillswap_bookings(id) ON DELETE RESTRICT,
  entry_type text NOT NULL CHECK (entry_type IN ('Booking', 'Refund', 'Earning')),
  amount integer NOT NULL CHECK (amount <> 0),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skillswap_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.skillswap_bookings(id) ON DELETE CASCADE,
  offer_id uuid NOT NULL REFERENCES public.skillswap_offers(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL REFERENCES public.skillswap_members(id) ON DELETE RESTRICT,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS skillswap_offers_mentor_idx ON public.skillswap_offers(mentor_id);
CREATE INDEX IF NOT EXISTS skillswap_slots_offer_idx ON public.skillswap_slots(offer_id, starts_at);
CREATE INDEX IF NOT EXISTS skillswap_bookings_learner_idx ON public.skillswap_bookings(learner_id, status);
CREATE INDEX IF NOT EXISTS skillswap_bookings_mentor_idx ON public.skillswap_bookings(mentor_id, status);
CREATE INDEX IF NOT EXISTS skillswap_ledger_member_idx ON public.skillswap_ledger(member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS skillswap_ratings_offer_idx ON public.skillswap_ratings(offer_id);

ALTER TABLE public.skillswap_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skillswap_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skillswap_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skillswap_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skillswap_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skillswap_ratings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.skillswap_members TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skillswap_offers TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skillswap_slots TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skillswap_bookings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skillswap_ledger TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skillswap_ratings TO anon, authenticated;

DROP POLICY IF EXISTS "shared_members_select" ON public.skillswap_members;
CREATE POLICY "shared_members_select" ON public.skillswap_members FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_members_insert" ON public.skillswap_members;
CREATE POLICY "shared_members_insert" ON public.skillswap_members FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_members_update" ON public.skillswap_members;
CREATE POLICY "shared_members_update" ON public.skillswap_members FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_members_delete" ON public.skillswap_members;
CREATE POLICY "shared_members_delete" ON public.skillswap_members FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_offers_select" ON public.skillswap_offers;
CREATE POLICY "shared_offers_select" ON public.skillswap_offers FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_offers_insert" ON public.skillswap_offers;
CREATE POLICY "shared_offers_insert" ON public.skillswap_offers FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_offers_update" ON public.skillswap_offers;
CREATE POLICY "shared_offers_update" ON public.skillswap_offers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_offers_delete" ON public.skillswap_offers;
CREATE POLICY "shared_offers_delete" ON public.skillswap_offers FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_slots_select" ON public.skillswap_slots;
CREATE POLICY "shared_slots_select" ON public.skillswap_slots FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_slots_insert" ON public.skillswap_slots;
CREATE POLICY "shared_slots_insert" ON public.skillswap_slots FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_slots_update" ON public.skillswap_slots;
CREATE POLICY "shared_slots_update" ON public.skillswap_slots FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_slots_delete" ON public.skillswap_slots;
CREATE POLICY "shared_slots_delete" ON public.skillswap_slots FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_bookings_select" ON public.skillswap_bookings;
CREATE POLICY "shared_bookings_select" ON public.skillswap_bookings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_bookings_insert" ON public.skillswap_bookings;
CREATE POLICY "shared_bookings_insert" ON public.skillswap_bookings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_bookings_update" ON public.skillswap_bookings;
CREATE POLICY "shared_bookings_update" ON public.skillswap_bookings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_bookings_delete" ON public.skillswap_bookings;
CREATE POLICY "shared_bookings_delete" ON public.skillswap_bookings FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_ledger_select" ON public.skillswap_ledger;
CREATE POLICY "shared_ledger_select" ON public.skillswap_ledger FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_ledger_insert" ON public.skillswap_ledger;
CREATE POLICY "shared_ledger_insert" ON public.skillswap_ledger FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_ledger_update" ON public.skillswap_ledger;
CREATE POLICY "shared_ledger_update" ON public.skillswap_ledger FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_ledger_delete" ON public.skillswap_ledger;
CREATE POLICY "shared_ledger_delete" ON public.skillswap_ledger FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_ratings_select" ON public.skillswap_ratings;
CREATE POLICY "shared_ratings_select" ON public.skillswap_ratings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_ratings_insert" ON public.skillswap_ratings;
CREATE POLICY "shared_ratings_insert" ON public.skillswap_ratings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_ratings_update" ON public.skillswap_ratings;
CREATE POLICY "shared_ratings_update" ON public.skillswap_ratings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_ratings_delete" ON public.skillswap_ratings;
CREATE POLICY "shared_ratings_delete" ON public.skillswap_ratings FOR DELETE TO anon, authenticated USING (true);

INSERT INTO public.skillswap_members (id, name, initials, role) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Aarav Mehta', 'AM', 'Frontend builder'),
  ('10000000-0000-4000-8000-000000000002', 'Maya Chen', 'MC', 'Design systems lead'),
  ('10000000-0000-4000-8000-000000000003', 'Noah Williams', 'NW', 'Data storyteller'),
  ('10000000-0000-4000-8000-000000000004', 'Sofia Rodriguez', 'SR', 'Language coach')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.skillswap_offers (id, mentor_id, title, category, level, duration_minutes, credit_cost) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'Figma to polished UI', 'Design', 'Intermediate', 60, 4),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'React patterns that scale', 'Technology', 'Advanced', 60, 5),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'Tell stories with data', 'Data', 'Beginner', 30, 2),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'Spanish conversation lab', 'Languages', 'Beginner', 30, 2),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'Build a better portfolio', 'Career', 'Intermediate', 60, 3),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', 'Typography for interfaces', 'Design', 'Beginner', 30, 1),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', 'SQL for curious minds', 'Technology', 'Intermediate', 60, 4),
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000004', 'Confident presentation English', 'Languages', 'Advanced', 60, 3),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000003', 'Dashboards that persuade', 'Data', 'Advanced', 60, 5),
  ('20000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000002', 'Design critique studio', 'Design', 'Advanced', 30, 2),
  ('20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'Git without the guesswork', 'Technology', 'Beginner', 30, 1),
  ('20000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000004', 'Accent and pronunciation clinic', 'Languages', 'Intermediate', 30, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.skillswap_slots (id, offer_id, starts_at, ends_at)
SELECT seed.id, seed.offer_id, now() + seed.start_offset, now() + seed.start_offset + make_interval(mins => seed.duration_minutes)
FROM (VALUES
  ('30000000-0000-4000-8000-000000000001'::uuid, '20000000-0000-4000-8000-000000000001'::uuid, interval '1 day 2 hours', 60),
  ('30000000-0000-4000-8000-000000000002'::uuid, '20000000-0000-4000-8000-000000000001'::uuid, interval '3 days 4 hours', 60),
  ('30000000-0000-4000-8000-000000000003'::uuid, '20000000-0000-4000-8000-000000000001'::uuid, interval '5 days 1 hour', 60),
  ('30000000-0000-4000-8000-000000000004'::uuid, '20000000-0000-4000-8000-000000000002'::uuid, interval '1 day 5 hours', 60),
  ('30000000-0000-4000-8000-000000000005'::uuid, '20000000-0000-4000-8000-000000000002'::uuid, interval '2 days 2 hours', 60),
  ('30000000-0000-4000-8000-000000000006'::uuid, '20000000-0000-4000-8000-000000000002'::uuid, interval '4 days 3 hours', 60),
  ('30000000-0000-4000-8000-000000000007'::uuid, '20000000-0000-4000-8000-000000000003'::uuid, interval '1 day 3 hours', 30),
  ('30000000-0000-4000-8000-000000000008'::uuid, '20000000-0000-4000-8000-000000000003'::uuid, interval '3 days 1 hour', 30),
  ('30000000-0000-4000-8000-000000000009'::uuid, '20000000-0000-4000-8000-000000000003'::uuid, interval '6 days 2 hours', 30),
  ('30000000-0000-4000-8000-000000000010'::uuid, '20000000-0000-4000-8000-000000000004'::uuid, interval '1 day 1 hour', 30),
  ('30000000-0000-4000-8000-000000000011'::uuid, '20000000-0000-4000-8000-000000000004'::uuid, interval '2 days 4 hours', 30),
  ('30000000-0000-4000-8000-000000000012'::uuid, '20000000-0000-4000-8000-000000000004'::uuid, interval '5 days 3 hours', 30),
  ('30000000-0000-4000-8000-000000000013'::uuid, '20000000-0000-4000-8000-000000000005'::uuid, interval '1 day 6 hours', 60),
  ('30000000-0000-4000-8000-000000000014'::uuid, '20000000-0000-4000-8000-000000000005'::uuid, interval '3 days 2 hours', 60),
  ('30000000-0000-4000-8000-000000000015'::uuid, '20000000-0000-4000-8000-000000000005'::uuid, interval '6 days 4 hours', 60),
  ('30000000-0000-4000-8000-000000000016'::uuid, '20000000-0000-4000-8000-000000000006'::uuid, interval '1 day 7 hours', 30),
  ('30000000-0000-4000-8000-000000000017'::uuid, '20000000-0000-4000-8000-000000000006'::uuid, interval '4 days 1 hour', 30),
  ('30000000-0000-4000-8000-000000000018'::uuid, '20000000-0000-4000-8000-000000000006'::uuid, interval '6 days 3 hours', 30),
  ('30000000-0000-4000-8000-000000000019'::uuid, '20000000-0000-4000-8000-000000000007'::uuid, interval '2 days 1 hour', 60),
  ('30000000-0000-4000-8000-000000000020'::uuid, '20000000-0000-4000-8000-000000000007'::uuid, interval '4 days 4 hours', 60),
  ('30000000-0000-4000-8000-000000000021'::uuid, '20000000-0000-4000-8000-000000000007'::uuid, interval '7 days 1 hour', 60),
  ('30000000-0000-4000-8000-000000000022'::uuid, '20000000-0000-4000-8000-000000000008'::uuid, interval '1 day 4 hours', 60),
  ('30000000-0000-4000-8000-000000000023'::uuid, '20000000-0000-4000-8000-000000000008'::uuid, interval '3 days 3 hours', 60),
  ('30000000-0000-4000-8000-000000000024'::uuid, '20000000-0000-4000-8000-000000000008'::uuid, interval '5 days 4 hours', 60),
  ('30000000-0000-4000-8000-000000000025'::uuid, '20000000-0000-4000-8000-000000000009'::uuid, interval '2 days 3 hours', 60),
  ('30000000-0000-4000-8000-000000000026'::uuid, '20000000-0000-4000-8000-000000000009'::uuid, interval '4 days 2 hours', 60),
  ('30000000-0000-4000-8000-000000000027'::uuid, '20000000-0000-4000-8000-000000000009'::uuid, interval '6 days 1 hour', 60),
  ('30000000-0000-4000-8000-000000000028'::uuid, '20000000-0000-4000-8000-000000000010'::uuid, interval '1 day 8 hours', 30),
  ('30000000-0000-4000-8000-000000000029'::uuid, '20000000-0000-4000-8000-000000000010'::uuid, interval '3 days 5 hours', 30),
  ('30000000-0000-4000-8000-000000000030'::uuid, '20000000-0000-4000-8000-000000000010'::uuid, interval '5 days 2 hours', 30),
  ('30000000-0000-4000-8000-000000000031'::uuid, '20000000-0000-4000-8000-000000000011'::uuid, interval '1 day 2 hours 30 minutes', 30),
  ('30000000-0000-4000-8000-000000000032'::uuid, '20000000-0000-4000-8000-000000000011'::uuid, interval '2 days 5 hours', 30),
  ('30000000-0000-4000-8000-000000000033'::uuid, '20000000-0000-4000-8000-000000000011'::uuid, interval '6 days 5 hours', 30),
  ('30000000-0000-4000-8000-000000000034'::uuid, '20000000-0000-4000-8000-000000000012'::uuid, interval '2 days 6 hours', 30),
  ('30000000-0000-4000-8000-000000000035'::uuid, '20000000-0000-4000-8000-000000000012'::uuid, interval '4 days 5 hours', 30),
  ('30000000-0000-4000-8000-000000000036'::uuid, '20000000-0000-4000-8000-000000000012'::uuid, interval '7 days 2 hours', 30)
) AS seed(id, offer_id, start_offset, duration_minutes)
ON CONFLICT (id) DO NOTHING;
