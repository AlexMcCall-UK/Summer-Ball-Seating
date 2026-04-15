# Database Utilities & Admin Operations

Quick reference for SQL queries, database maintenance, and common admin tasks.

---

## 📊 Viewing Data

### See All Invitations (All Imported Guests)

```sql
SELECT 
  order_id,
  email,
  student_name,
  quantity,
  purchase_date,
  created_at
FROM public.invitations
ORDER BY created_at DESC;
```

**Output**: Shows all imported ticketholders.

### See All Guests (Who Logged In)

```sql
SELECT 
  g.id,
  g.name,
  g.place_card_name,
  g.dietary_requirement,
  g.alcohol_preference,
  g.is_locked,
  a.email,
  g.created_at
FROM public.guests g
JOIN auth.users a ON g.user_id = a.id
ORDER BY g.created_at DESC;
```

**Output**: Guests who have logged in and created profiles.

### See All Seats (With Guest Names)

```sql
SELECT 
  t.table_number,
  s.seat_number,
  g.name,
  g.dietary_requirement,
  s.assigned_at
FROM public.seats s
JOIN public.tables t ON s.table_id = t.id
LEFT JOIN public.guests g ON s.guest_id = g.id
ORDER BY t.table_number, s.seat_number;
```

**Output**: All 350 seats with guest assignments (if occupied).

### Count Occupancy by Table

```sql
SELECT 
  t.table_number,
  COUNT(s.id) AS total_seats,
  COUNT(g.id) AS occupied_seats,
  (COUNT(s.id) - COUNT(g.id)) AS available_seats
FROM public.tables t
LEFT JOIN public.seats s ON t.id = s.table_id
LEFT JOIN public.guests g ON s.guest_id = g.id
GROUP BY t.table_number
ORDER BY t.table_number;
```

**Output**: Real-time occupancy per table (same as dashboard).

### Find Unassigned Guests (No Seat)

```sql
SELECT 
  g.name,
  a.email,
  g.dietary_requirement,
  g.alcohol_preference,
  g.created_at
FROM public.guests g
JOIN auth.users a ON g.user_id = a.id
WHERE g.seat_id IS NULL
ORDER BY g.created_at;
```

**Output**: Guests who logged in but haven't selected a seat yet.

### Find Locked Guests

```sql
SELECT 
  g.name,
  a.email,
  t.table_number,
  s.seat_number,
  g.is_locked
FROM public.guests g
JOIN auth.users a ON g.user_id = a.id
LEFT JOIN public.seats s ON g.seat_id = s.id
LEFT JOIN public.tables t ON s.table_id = t.id
WHERE g.is_locked = TRUE
ORDER BY t.table_number;
```

**Output**: Guests locked in by admin (cannot change seats).

### List All Admin Users

```sql
SELECT 
  id,
  email,
  user_metadata->>'is_admin' AS is_admin,
  created_at
FROM auth.users
WHERE user_metadata->>'is_admin' = 'true'
ORDER BY created_at;
```

**Output**: All users with admin privileges.

---

## ✏️ Modifying Data

### Make a User Admin

```sql
UPDATE auth.users
SET user_metadata = jsonb_set(user_metadata, '{is_admin}', 'true'::jsonb)
WHERE email = 'admin@example.com';
```

**Result**: User can now access `/admin` pages.

### Remove Admin Privileges

```sql
UPDATE auth.users
SET user_metadata = jsonb_set(user_metadata, '{is_admin}', 'false'::jsonb)
WHERE email = 'admin@example.com';
```

**Result**: User downgraded to guest (only sees `/seating`).

### Lock a Specific Guest

```sql
UPDATE public.guests
SET is_locked = TRUE
WHERE id = '<guest_uuid>';
```

**Result**: Guest cannot change seats (only admin can unlock).

### Unlock a Guest

```sql
UPDATE public.guests
SET is_locked = FALSE
WHERE id = '<guest_uuid>';
```

**Result**: Guest can now change their seat assignment.

### Change Guest's Seat

```sql
-- First, find the seat ID:
SELECT id FROM public.seats 
WHERE table_id = (SELECT id FROM public.tables WHERE table_number = 5)
AND seat_number = 3;

-- Then update guest:
UPDATE public.guests
SET seat_id = '<seat_uuid>'
WHERE id = '<guest_uuid>';
```

**Result**: Guest is reassigned to new seat.

### Unassign Guest from Seat

```sql
UPDATE public.guests
SET seat_id = NULL
WHERE id = '<guest_uuid>';
```

**Result**: Guest loses their seat (can select again).

### Update Guest Info (Dietary, Alcohol)

```sql
UPDATE public.guests
SET 
  dietary_requirement = 'Vegan',
  dietary_other = 'Also kosher',
  alcohol_preference = 'non-alcoholic'
WHERE id = '<guest_uuid>';
```

**Result**: Guest profile updated (e.g., by admin request).

### Delete a Guest Record

```sql
DELETE FROM public.guests
WHERE id = '<guest_uuid>';
```

**Warning**: This also releases their seat. Cannot be undone easily.

---

## 🗑️ Cleanup & Data Management

### Remove Invitation (Guest Didn't Show Up)

```sql
DELETE FROM public.invitations
WHERE email = 'noshow@example.com';
```

**Result**: Guest can no longer log in with that email.

### Clear All Guest Data (Reuse Database for Next Event)

```sql
-- WARNING: This deletes all seats and guests!
DELETE FROM public.guests;
DELETE FROM public.invitations;
DELETE FROM public.seats;

-- Recreate 350 empty seats:
INSERT INTO public.seats (table_id, seat_number)
SELECT t.id, s.seat_number 
FROM public.tables t 
CROSS JOIN (SELECT GENERATE_SERIES(1, 10) AS seat_number) s
ON CONFLICT DO NOTHING;
```

**Use Case**: 2027 event wants to reuse same database.

### Release All Locks (Allow Everyone to Change Seats)

```sql
UPDATE public.guests
SET is_locked = FALSE
WHERE is_locked = TRUE;
```

**Result**: All guests can now reassign themselves.

### Lock All Guests (Freeze Seating)

```sql
UPDATE public.guests
SET is_locked = TRUE
WHERE is_locked = FALSE;
```

**Result**: No guests can change seats (admin-only control).

---

## 📈 Database Statistics

### Total Stats

```sql
SELECT 
  (SELECT COUNT(*) FROM public.invitations) AS total_invitations,
  (SELECT COUNT(*) FROM public.guests) AS total_guests_logged_in,
  (SELECT COUNT(*) FROM public.guests WHERE seat_id IS NOT NULL) AS guests_with_seats,
  (SELECT COUNT(*) FROM public.guests WHERE seat_id IS NULL) AS guests_without_seats,
  (SELECT COUNT(DISTINCT user_id) FROM auth.users) AS total_users,
  (SELECT COUNT(*) FROM public.seats WHERE guest_id IS NOT NULL) AS occupied_seats,
  (SELECT COUNT(*) FROM public.seats WHERE guest_id IS NULL) AS empty_seats;
```

**Output**: High-level stats for event monitoring.

### Database Size

```sql
SELECT 
  pg_size_pretty(pg_database_size(current_database())) AS database_size,
  pg_size_pretty(pg_total_relation_size('public.guests')) AS guests_table_size,
  pg_size_pretty(pg_total_relation_size('public.seats')) AS seats_table_size,
  pg_size_pretty(pg_total_relation_size('public.invitations')) AS invitations_table_size;
```

**Output**: Space usage (verify you're under free tier limit).

### Slow Queries (Performance Check)

```sql
SELECT 
  query,
  mean_exec_time,
  calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;
```

**Output**: Which queries are slowest (if running on Supabase Pro).

*Note: Requires `pg_stat_statements` extension (available on paid Supabase plans).*

---

## 🔧 Maintenance

### Rebuild Indexes (Optimize Performance)

```sql
REINDEX TABLE CONCURRENTLY public.guests;
REINDEX TABLE CONCURRENTLY public.seats;
REINDEX TABLE CONCURRENTLY public.invitations;
```

**Use**: Run if queries are getting slow (doesn't lock tables).

### Vacuum & Analyze (Clean Up)

```sql
VACUUM ANALYZE public.guests;
VACUUM ANALYZE public.seats;
VACUUM ANALYZE public.invitations;
```

**Use**: Clean up deleted rows and update query planner stats.

### Check Foreign Keys

```sql
SELECT 
  constraint_name,
  table_name,
  column_name
FROM information_schema.key_column_usage
WHERE table_schema = 'public'
ORDER BY table_name;
```

**Output**: All foreign key relationships.

### View All RLS Policies

```sql
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;
```

**Output**: All Row-Level Security rules (verify they're enabled).

---

## 🐛 Troubleshooting Queries

### Find Orphaned Seats (Guest Deleted But Seat References Remain)

```sql
SELECT s.id, s.table_id, s.seat_number, s.guest_id
FROM public.seats s
LEFT JOIN public.guests g ON s.guest_id = g.id
WHERE s.guest_id IS NOT NULL AND g.id IS NULL;
```

**Action**: Clean up with:
```sql
UPDATE public.seats SET guest_id = NULL 
WHERE guest_id IS NOT NULL AND guest_id NOT IN (SELECT id FROM public.guests);
```

### Find Guests Without User Records

```sql
SELECT g.id, g.name
FROM public.guests g
LEFT JOIN auth.users u ON g.user_id = u.id
WHERE u.id IS NULL;
```

**Action**: These guests have invalid references. Delete with:
```sql
DELETE FROM public.guests 
WHERE user_id NOT IN (SELECT id FROM auth.users);
```

### Duplicate Emails (Should Not Happen)

```sql
SELECT email, COUNT(*) as count
FROM public.invitations
GROUP BY email
HAVING COUNT(*) > 1;
```

**Result**: Should return 0 rows. If found, manually merge in Supabase UI.

---

## 📋 Pre-Event Checklist SQL

Run these right before event starts (May 8):

```sql
-- 1. Verify 350 seats exist and are empty
SELECT COUNT(*) as empty_seats FROM public.seats WHERE guest_id IS NULL;
-- Should be 350 if fresh start

-- 2. Verify all invitations imported
SELECT COUNT(*) FROM public.invitations;
-- Should match CSV row count

-- 3. Check no guests locked yet
SELECT COUNT(*) FROM public.guests WHERE is_locked = TRUE;
-- Should be 0 (unlock admin hasn't run yet)

-- 4. List all admins
SELECT email FROM auth.users WHERE user_metadata->>'is_admin' = 'true';
-- Should list all admin emails

-- 5. View database size
SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size;
-- Should be < 100 MB (well under free tier limit)
```

---

## 🎯 Post-Event Analysis SQL

After May 8, run these for report:

```sql
-- Guest attendance
SELECT COUNT(DISTINCT user_id) as attendees FROM public.guests;

-- Dietary summary
SELECT 
  dietary_requirement,
  COUNT(*) as count
FROM public.guests
GROUP BY dietary_requirement
ORDER BY count DESC;

-- Alcohol preference
SELECT 
  alcohol_preference,
  COUNT(*) as count
FROM public.guests
GROUP BY alcohol_preference;

-- Most popular tables (for future planning)
SELECT 
  t.table_number,
  COUNT(s.guest_id) as occupied
FROM public.tables t
LEFT JOIN public.seats s ON t.id = s.table_id
GROUP BY t.table_number
ORDER BY occupied DESC;

-- Export all guest data (for catering/place cards)
SELECT 
  t.table_number,
  s.seat_number,
  g.place_card_name,
  g.dietary_requirement,
  g.alcohol_preference,
  a.email
FROM public.guests g
JOIN auth.users a ON g.user_id = a.id
LEFT JOIN public.seats s ON g.seat_id = s.id
LEFT JOIN public.tables t ON s.table_id = t.id
ORDER BY t.table_number, s.seat_number;
```

---

## 📚 Helpful Resources

- **Supabase SQL Editor**: Dashboard → SQL Editor (run queries here)
- **Supabase Table Editor**: Dashboard → Tables (view/edit data visually)
- **PostgreSQL Docs**: https://www.postgresql.org/docs/
- **Supabase Docs**: https://supabase.com/docs/guides/database/

---

## Quick Copy-Paste Templates

### Add 50 New Invitations from CSV Data

```sql
INSERT INTO public.invitations (order_id, email, student_name, student_id, quantity, purchase_date)
VALUES 
  ('order-001', 'guest1@example.com', 'Guest One', 'STU001', 1, '2025-01-15'),
  ('order-002', 'guest2@example.com', 'Guest Two', 'STU002', 1, '2025-01-15'),
  -- Add more rows here
ON CONFLICT (order_id) DO NOTHING;
```

### Export Guest List as JSON

```sql
SELECT json_agg(
  jsonb_build_object(
    'name', g.name,
    'email', a.email,
    'table', t.table_number,
    'seat', s.seat_number,
    'dietary', g.dietary_requirement,
    'alcohol', g.alcohol_preference
  )
) as guest_list
FROM public.guests g
JOIN auth.users a ON g.user_id = a.id
LEFT JOIN public.seats s ON g.seat_id = s.id
LEFT JOIN public.tables t ON s.table_id = t.id;
```

---

**Note**: Always back up data before running DELETE or UPDATE commands!
