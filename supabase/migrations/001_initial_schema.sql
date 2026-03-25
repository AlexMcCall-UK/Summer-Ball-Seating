-- Summer Ball Seating Database Schema
-- Run this in Supabase SQL Editor to set up the database

-- ============================================================================
-- 1. CREATE TABLES
-- ============================================================================

-- Invitations table (for tracking CSV imports and email sends)
CREATE TABLE IF NOT EXISTS public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, sent, accepted
  invited_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  first_access_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Tables (seating layout)
CREATE TABLE IF NOT EXISTS public.tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number INT UNIQUE NOT NULL,
  max_seats INT NOT NULL DEFAULT 10,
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
ADD CONSTRAINT fk_seats_guest_id 
FOREIGN KEY (guest_id) 
REFERENCES public.guests(id) 
ON DELETE SET NULL;

-- Create unique index to prevent double-assignment: no guest can be in multiple seats
CREATE UNIQUE INDEX unique_guest_per_seat ON public.seats(guest_id) WHERE guest_id IS NOT NULL;

-- ============================================================================
-- 2. CREATE INDEXES
-- ============================================================================

CREATE INDEX idx_invitations_email ON public.invitations(email);
CREATE INDEX idx_invitations_status ON public.invitations(status);
CREATE INDEX idx_guests_user_id ON public.guests(user_id);
CREATE INDEX idx_guests_seat_id ON public.guests(seat_id);
CREATE INDEX idx_seats_table_id ON public.seats(table_id);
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

-- INVITATIONS: Admin only
CREATE POLICY "Admin can view invitations"
  ON public.invitations FOR SELECT
  USING (auth.jwt()->>'is_admin' = 'true');

CREATE POLICY "Admin can insert invitations"
  ON public.invitations FOR INSERT
  WITH CHECK (auth.jwt()->>'is_admin' = 'true');

CREATE POLICY "Admin can update invitations"
  ON public.invitations FOR UPDATE
  USING (auth.jwt()->>'is_admin' = 'true');

-- TABLES: Everyone can view (static data)
CREATE POLICY "Everyone can view tables"
  ON public.tables FOR SELECT
  USING (true);

-- SEATS: Everyone can view (static seat layout)
CREATE POLICY "Everyone can view seats"
  ON public.seats FOR SELECT
  USING (true);

-- GUESTS: Users see own, Admin sees all
CREATE POLICY "Users can view own guest record"
  ON public.guests FOR SELECT
  USING (auth.uid() = user_id OR auth.jwt()->>'is_admin' = 'true');

CREATE POLICY "Users can insert own guest record"
  ON public.guests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own guest record"
  ON public.guests FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can manage all guests"
  ON public.guests FOR ALL
  USING (auth.jwt()->>'is_admin' = 'true');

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
CREATE TRIGGER update_invitations_updated_at BEFORE UPDATE ON public.invitations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_seats_updated_at BEFORE UPDATE ON public.seats
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_guests_updated_at BEFORE UPDATE ON public.guests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- NEXT STEPS
-- ============================================================================
-- 1. Run this SQL in Supabase SQL Editor
-- 2. Set up Supabase Auth email templates
-- 3. Test RLS by creating a test user and checking access
-- 4. Create an admin user and set is_admin = true in user_metadata
