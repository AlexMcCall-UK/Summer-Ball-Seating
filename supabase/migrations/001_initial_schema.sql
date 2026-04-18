-- Summer Ball Seating Database Schema
-- Run this in Supabase SQL Editor to set up the database

-- ============================================================================
-- 1. CREATE TABLES
-- ============================================================================

-- ============================================================================
-- 1. CREATE/UPDATE TABLES
-- ============================================================================

-- Invitations table (for tracking CSV imports from ticketing system)
-- First, handle migration from old schema if needed
ALTER TABLE IF EXISTS public.invitations DROP COLUMN IF EXISTS name;
ALTER TABLE IF EXISTS public.invitations DROP COLUMN IF EXISTS status;
ALTER TABLE IF EXISTS public.invitations DROP COLUMN IF EXISTS invited_at;
ALTER TABLE IF EXISTS public.invitations DROP COLUMN IF EXISTS first_access_at;

-- Convert order_id from UUID to TEXT if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'invitations' AND column_name = 'order_id') THEN
    -- Drop the constraint if it exists
    ALTER TABLE public.invitations DROP CONSTRAINT IF EXISTS invitations_order_id_key;
    -- Alter the column type
    ALTER TABLE public.invitations ALTER COLUMN order_id TYPE TEXT;
    -- Re-add unique constraint
    ALTER TABLE public.invitations ADD CONSTRAINT invitations_order_id_key UNIQUE (order_id);
  ELSE
    -- Column doesn't exist, will be created below
    NULL;
  END IF;
END $$;

ALTER TABLE IF EXISTS public.invitations ADD COLUMN IF NOT EXISTS student_id TEXT;
ALTER TABLE IF EXISTS public.invitations ADD COLUMN IF NOT EXISTS student_name TEXT;
ALTER TABLE IF EXISTS public.invitations ADD COLUMN IF NOT EXISTS quantity INT;
ALTER TABLE IF EXISTS public.invitations ADD COLUMN IF NOT EXISTS purchase_date DATE;

-- If table doesn't exist, create it with new schema
CREATE TABLE IF NOT EXISTS public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  student_id TEXT,
  student_name TEXT NOT NULL,
  quantity INT,
  purchase_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Tables (seating layout)
-- Tables (seating layout)
-- First, add is_reserved column if it doesn't exist
ALTER TABLE IF EXISTS public.tables ADD COLUMN IF NOT EXISTS is_reserved BOOLEAN DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number INT UNIQUE NOT NULL,
  max_seats INT NOT NULL DEFAULT 10,
  is_reserved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Seats (individual seats)
CREATE TABLE IF NOT EXISTS public.seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID NOT NULL REFERENCES public.tables(id) ON DELETE CASCADE,
  seat_number INT NOT NULL,
  guest_id UUID,
  assigned_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(table_id, seat_number)
);

-- Guests (guest info)
CREATE TABLE IF NOT EXISTS public.guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  place_card_name TEXT NOT NULL,
  dietary_requirement TEXT NOT NULL,
  dietary_other TEXT,
  alcohol_preference TEXT NOT NULL, -- alcoholic, non-alcoholic
  seat_id UUID REFERENCES public.seats(id) ON DELETE SET NULL,
  is_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id)
);

-- Add foreign key from seats to guests
ALTER TABLE public.seats
DROP CONSTRAINT IF EXISTS fk_seats_guest_id;

ALTER TABLE public.seats
ADD CONSTRAINT fk_seats_guest_id 
FOREIGN KEY (guest_id) 
REFERENCES public.guests(id) 
ON DELETE SET NULL;

-- Create unique index to prevent double-assignment: no guest can be in multiple seats
DROP INDEX IF EXISTS unique_guest_per_seat;
CREATE UNIQUE INDEX unique_guest_per_seat ON public.seats(guest_id) WHERE guest_id IS NOT NULL;

-- ============================================================================
-- 2. CREATE INDEXES
-- ============================================================================

DROP INDEX IF EXISTS idx_invitations_email;
CREATE INDEX idx_invitations_email ON public.invitations(email);

DROP INDEX IF EXISTS idx_invitations_order_id;
CREATE INDEX idx_invitations_order_id ON public.invitations(order_id);

DROP INDEX IF EXISTS idx_invitations_email_order_id;
CREATE INDEX idx_invitations_email_order_id ON public.invitations(email, order_id);

DROP INDEX IF EXISTS idx_guests_user_id;
CREATE INDEX idx_guests_user_id ON public.guests(user_id);

DROP INDEX IF EXISTS idx_guests_seat_id;
CREATE INDEX idx_guests_seat_id ON public.guests(seat_id);

DROP INDEX IF EXISTS idx_seats_table_id;
CREATE INDEX idx_seats_table_id ON public.seats(table_id);

DROP INDEX IF EXISTS idx_seats_guest_id;
CREATE INDEX idx_seats_guest_id ON public.seats(guest_id);

-- ============================================================================
-- 3. SEED INITIAL DATA
-- ============================================================================

-- Insert 35 tables
INSERT INTO public.tables (table_number, max_seats)
SELECT 
  GENERATE_SERIES(1, 35) AS table_number,
  10 AS max_seats
ON CONFLICT DO NOTHING;

-- Insert 350 seats (10 per table)
INSERT INTO public.seats (table_id, seat_number)
SELECT 
  t.id,
  s.seat_number
FROM public.tables t
CROSS JOIN (
  SELECT GENERATE_SERIES(1, 10) AS seat_number
) s
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;

-- INVITATIONS: Public lookup for login, Admin for management
-- Allow public SELECT for login verification (will be checked via API)
DROP POLICY IF EXISTS "Public can view own invitation for login" ON public.invitations;
CREATE POLICY "Public can view own invitation for login"
  ON public.invitations FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin can view all invitations" ON public.invitations;
CREATE POLICY "Admin can view all invitations"
  ON public.invitations FOR SELECT
  USING (auth.jwt()->>'is_admin' = 'true');

DROP POLICY IF EXISTS "Admin can insert invitations" ON public.invitations;
CREATE POLICY "Admin can insert invitations"
  ON public.invitations FOR INSERT
  WITH CHECK (auth.jwt()->>'is_admin' = 'true');

DROP POLICY IF EXISTS "Admin can update invitations" ON public.invitations;
CREATE POLICY "Admin can update invitations"
  ON public.invitations FOR UPDATE
  USING (auth.jwt()->>'is_admin' = 'true');

DROP POLICY IF EXISTS "Admin can delete invitations" ON public.invitations;
CREATE POLICY "Admin can delete invitations"
  ON public.invitations FOR DELETE
  USING (auth.jwt()->>'is_admin' = 'true');

-- TABLES: Everyone can view (static data)
DROP POLICY IF EXISTS "Everyone can view tables" ON public.tables;
CREATE POLICY "Everyone can view tables"
  ON public.tables FOR SELECT
  USING (true);

-- SEATS: Everyone can view (static seat layout)
DROP POLICY IF EXISTS "Everyone can view seats" ON public.seats;
CREATE POLICY "Everyone can view seats"
  ON public.seats FOR SELECT
  USING (true);

-- GUESTS: Users see own, Admin sees all
DROP POLICY IF EXISTS "Users can view own guest record" ON public.guests;
CREATE POLICY "Users can view own guest record"
  ON public.guests FOR SELECT
  USING (auth.uid() = user_id OR auth.jwt()->>'is_admin' = 'true');

DROP POLICY IF EXISTS "Users can insert own guest record" ON public.guests;
CREATE POLICY "Users can insert own guest record"
  ON public.guests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own guest record" ON public.guests;
CREATE POLICY "Users can update own guest record"
  ON public.guests FOR UPDATE
  USING (auth.uid() = user_id AND NOT is_locked)
  WITH CHECK (auth.uid() = user_id AND NOT is_locked);

DROP POLICY IF EXISTS "Admin can manage all guests" ON public.guests;
CREATE POLICY "Admin can manage all guests"
  ON public.guests FOR ALL
  USING (auth.jwt()->>'is_admin' = 'true');

-- SEATS: Prevent locked guests from modifying seat assignments
DROP POLICY IF EXISTS "Users can manage seat assignment if not locked" ON public.seats;
CREATE POLICY "Users can manage seat assignment if not locked"
  ON public.seats FOR UPDATE
  USING (
    -- Allow update only if guest_id is NULL or the associated guest is not locked
    guest_id IS NULL OR 
    NOT EXISTS (
      SELECT 1 FROM public.guests 
      WHERE public.guests.id = public.seats.guest_id 
      AND public.guests.is_locked = true
    )
  )
  WITH CHECK (
    -- Allow update only if new guest_id is NULL or the guest is not locked
    guest_id IS NULL OR 
    NOT EXISTS (
      SELECT 1 FROM public.guests 
      WHERE public.guests.id = public.seats.guest_id 
      AND public.guests.is_locked = true
    )
  );

-- ============================================================================
-- 5. HELPER FUNCTIONS
-- ============================================================================

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_invitations_updated_at ON public.invitations;
CREATE TRIGGER update_invitations_updated_at BEFORE UPDATE ON public.invitations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_seats_updated_at ON public.seats;
CREATE TRIGGER update_seats_updated_at BEFORE UPDATE ON public.seats
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_guests_updated_at ON public.guests;
CREATE TRIGGER update_guests_updated_at BEFORE UPDATE ON public.guests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 6. RPC FUNCTIONS
-- ============================================================================

-- Function to get unregistered invitations (invitations without a guest record)
CREATE OR REPLACE FUNCTION get_unregistered_invitations()
RETURNS TABLE (
  id UUID,
  order_id TEXT,
  email TEXT,
  student_id TEXT,
  student_name TEXT,
  quantity INT,
  purchase_date DATE,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    i.id,
    i.order_id,
    i.email,
    i.student_id,
    i.student_name,
    i.quantity,
    i.purchase_date,
    i.created_at,
    i.updated_at
  FROM public.invitations i
  WHERE
    -- Group 1: Email not in auth.users (never signed up)
    LOWER(i.email) NOT IN (
      SELECT LOWER(u.email)
      FROM auth.users u
    )
    OR
    -- Group 2: Email in auth.users but user has no guest (signed up, no details filled)
    (
      LOWER(i.email) IN (
        SELECT LOWER(u.email)
        FROM auth.users u
        WHERE NOT EXISTS (
          SELECT 1 FROM public.guests g WHERE g.user_id = u.id
        )
      )
    )
  ORDER BY i.created_at DESC;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public;

-- ============================================================================
-- NEXT STEPS
-- ============================================================================
-- 1. Run this SQL in Supabase SQL Editor
-- 2. Test authentication with email + order_id
-- 3. Create admin users via the admin dashboard or by setting is_admin in user_metadata
-- 4. Verify RLS policies work correctly
