# Setup & Implementation Guide

Complete guide for setting up the Summer Ball Seating system for future events.

> **For deployment to production**, see [DEPLOYMENT.md](DEPLOYMENT.md)

---

## Current Project Status

### ✅ Completed Phases

#### Phase 1: Project Scaffolding
- [x] Next.js 14 project structure
- [x] TypeScript configuration
- [x] Tailwind CSS + shadcn/ui setup
- [x] Supabase client (`lib/supabase.ts`)
- [x] Environment variables setup (`.env.local`)

#### Phase 2: Database Schema
- [x] Full SQL migration (`supabase/migrations/001_initial_schema.sql`)
- [x] Tables: `invitations`, `tables`, `seats`, `guests`, `auth.users`
- [x] Foreign key relationships
- [x] Performance indexes
- [x] Row-Level Security (RLS) policies
- [x] 35 tables × 10 seats = 350 seats initialized
- [x] Timestamp triggers for `created_at` / `updated_at`

#### Phase 3: Authentication
- [x] Email + Order ID login flow (replaced magic links)
- [x] Login page (`app/(auth)/login/page.tsx`)
- [x] Auth endpoint (`app/api/auth/login/route.ts`)
- [x] Admin role verification
- [x] Session management
- [x] Logout page (`app/(auth)/logout/page.tsx`)

#### Phase 4: Guest Features
- [x] Seating dashboard (`app/(guest)/seating/page.tsx`)
- [x] Table browsing with live occupancy
- [x] Seat selection with race condition prevention
- [x] Guest profile form (dietary, alcohol, place card name)
- [x] Profile API endpoint (`app/api/guests/profile/route.ts`)

#### Phase 5: Admin Features
- [x] Admin dashboard (`app/(admin)/dashboard/page.tsx`) - real-time occupancy
- [x] Guest list viewer (`app/(admin)/guests/page.tsx`) - edit guest info
- [x] CSV import (`app/(admin)/invitations/page.tsx`) - bulk invite guests
- [x] CSV export (`app/(admin)/export/page.tsx`) - export guest data
- [x] Lock/unlock guests (`app/api/admin/lock-guests/route.ts`)
- [x] Admin user management (`app/(admin)/admins/page.tsx`)

### 🚀 Ready for Production

This system is **fully functional** and ready for the May 8, 2026 event.

---

## Local Development Setup (New Developer)

### Step 1: Prerequisites

Ensure you have:
- Node.js 18+ (`node --version`)
- npm 9+ (`npm --version`)
- Git (`git --version`)
- A Supabase account (free at supabase.com)

### Step 2: Clone Repository

```bash
git clone <repository_url>
cd Summer-Ball-Seating
```

### Step 3: Install Dependencies

```bash
npm install
```

Wait for npm to download and build (~1-2 minutes).

### Step 4: Configure Local Supabase Project

**Option A: Use Existing Dev Project** (fastest)
- Ask project owner for `.env.local` file or keys
- Create `.env.local` in project root:
  ```env
  NEXT_PUBLIC_SUPABASE_URL=<url_here>
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<key_here>
  ```

**Option B: Create New Dev Project** (isolated testing)
1. Go to [supabase.com](https://supabase.com)
2. Create new project (free tier)
3. Copy URL & Anon Key to `.env.local` (see above)
4. Go to SQL Editor → New Query
5. Paste contents of `supabase/migrations/001_initial_schema.sql`
6. Click Run

### Step 5: Start Development Server

```bash
npm run dev
```

Visit http://localhost:3000 → should redirect to `/login`

### Step 6: Test Login

1. Go to http://localhost:3000/login
2. Enter any email + any order ID (system will create guest)
3. Should redirect to `/seating` or `/admin/dashboard` (based on role)

**Troubleshooting**: If login fails, check:
- `.env.local` exists in project root
- Supabase URL & key are correct
- Network connection is active

---

## Development Workflow

### Running Tests (TypeScript)

```bash
npm run type-check
```

Finds all type errors before building.

### Building for Production

```bash
npm run build
```

Creates optimized Next.js build in `.next/` directory.
- Runs TypeScript check
- Optimizes code
- Shows any errors

### Code Quality

```bash
npm run lint
```

Checks code style (if eslint configured).

---

## Database Schema Reference

### Tables & Columns

#### `invitations` (guest sign-up list)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Primary key |
| `order_id` | TEXT | Unique ticket order ID from CSV |
| `email` | TEXT | Guest email (indexed) |
| `student_name` | TEXT | Guest full name |
| `student_id` | TEXT | Optional student ID |
| `quantity` | INT | Ticket quantity |
| `purchase_date` | DATE | When tickets purchased |
| `created_at` | TIMESTAMP | Auto-set on insert |
| `updated_at` | TIMESTAMP | Auto-set on update |

**Usage**: Admin uploads CSV → rows inserted into this table. Guests use `email + order_id` to log in.

#### `guests` (guest profile & seat assignment)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Primary key |
| `user_id` | UUID | FK to `auth.users` (one-to-one) |
| `name` | TEXT | Guest full name |
| `place_card_name` | TEXT | Name for place card |
| `dietary_requirement` | TEXT | Vegetarian, Vegan, etc. |
| `dietary_other` | TEXT | Custom dietary notes |
| `alcohol_preference` | TEXT | 'alcoholic' or 'non-alcoholic' |
| `seat_id` | UUID | FK to `seats` (can be NULL) |
| `is_locked` | BOOLEAN | Admin-set to freeze changes |
| `created_at` | TIMESTAMP | Auto-set on first login |
| `updated_at` | TIMESTAMP | Auto-set on changes |

**Usage**: Created when guest first logs in. Updated when guest fills profile or changes seat.

#### `tables` (seating layout)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Primary key |
| `table_number` | INT | 1-35, unique |
| `max_seats` | INT | Default 10 |
| `is_reserved` | BOOLEAN | Admin can reserve entire table |
| `created_at` | TIMESTAMP | Auto-set on insert |

**Usage**: Static. 35 rows (initialized on first migration run).

#### `seats` (individual seat assignments)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Primary key |
| `table_id` | UUID | FK to `tables` |
| `seat_number` | INT | 1-10 per table |
| `guest_id` | UUID | FK to `guests` (nullable) |
| `assigned_at` | TIMESTAMP | When guest claimed seat |
| `created_at` | TIMESTAMP | Auto-set on insert |
| `updated_at` | TIMESTAMP | Auto-set on update |

**Constraint**: `UNIQUE(table_id, seat_number)` - only one seat per table/number pair

**Usage**: 350 rows (35 tables × 10 seats). Populated on migration. Updated when guests select/unselect seats.

#### `auth.users` (Supabase managed)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Primary key |
| `email` | TEXT | Unique email |
| `user_metadata` | JSONB | `{ "is_admin": true/false }` |

**Usage**: Managed by Supabase Auth. Set `is_admin: true` to create admin users.

---

## API Endpoints Reference

### Authentication

#### `POST /api/auth/login`
Logs in guest or admin with email + order ID.

**Request**:
```json
{
  "email": "guest@example.com",
  "orderId": "abc123xyz"
}
```

**Response**:
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "email": "guest@example.com",
    "is_admin": false
  }
}
```

**Errors**:
- `400`: Missing email or orderId
- `401`: Invalid credentials (no email+orderId match in invitations)
- `409`: User already exists
- `500`: Supabase error

---

### Seats & Tables

#### `GET /api/tables/list`
Get all tables with seat counts and guest names.

**Response**:
```json
{
  "data": [
    {
      "id": "uuid",
      "table_number": 1,
      "max_seats": 10,
      "occupancy": 7,
      "available": 3,
      "seats": [
        { "seat_number": 1, "guest_name": "John Smith" },
        { "seat_number": 2, "guest_name": "Jane Doe" },
        ...
      ]
    },
    ...
  ]
}
```

#### `POST /api/seats/select`
Assign logged-in guest to a seat (race condition safe).

**Request**:
```json
{
  "seatId": "uuid"
}
```

**Response**:
```json
{
  "success": true,
  "seat": { "id": "uuid", "table_id": "uuid", "seat_number": 3 }
}
```

**Errors**:
- `400`: Seat not available or guest not authenticated
- `409`: Seat already taken by another guest
- `422`: Guest already locked in

---

### Guests

#### `GET /api/guests/profile`
Get logged-in guest's profile.

**Response**:
```json
{
  "guest": {
    "id": "uuid",
    "user_id": "uuid",
    "name": "John Smith",
    "place_card_name": "John S.",
    "dietary_requirement": "Vegetarian",
    "dietary_other": null,
    "alcohol_preference": "non-alcoholic",
    "seat": {
      "id": "uuid",
      "table_number": 5,
      "seat_number": 3
    },
    "is_locked": false
  }
}
```

#### `PATCH /api/guests/profile`
Update guest profile (name, dietary, alcohol, place card).

**Request**:
```json
{
  "name": "John Smith",
  "place_card_name": "JS",
  "dietary_requirement": "Pescatarian",
  "dietary_other": "Allergic to shellfish",
  "alcohol_preference": "alcoholic"
}
```

**Response**: Updated guest object

---

### Admin Endpoints

#### `POST /api/admin/upload-invitations`
Bulk import guests from CSV file.

**Request**: FormData with `file` (CSV)

**CSV Format**:
```
order_id,email,student_name,student_id,quantity,purchase_date
1234,john@example.com,John Smith,STU001,1,2025-01-15
5678,jane@example.com,Jane Doe,STU002,1,2025-01-15
```

**Response**:
```json
{
  "success": true,
  "imported": 2,
  "skipped": 0,
  "errors": []
}
```

#### `POST /api/admin/lock-guests`
Freeze all guest seat selections (no further changes allowed).

**Request**: (empty body)

**Response**:
```json
{
  "success": true,
  "locked_count": 245
}
```

#### `GET /api/admin/manage-admins?action=list`
List all admin users.

**Response**:
```json
{
  "admins": [
    { "id": "uuid", "email": "admin@example.com" },
    ...
  ]
}
```

#### `POST /api/admin/manage-admins`
Add or remove admin privileges.

**Request**:
```json
{
  "action": "make-admin" | "remove-admin",
  "email": "user@example.com"
}
```

---

## Environment Variables Reference

### Development (`.env.local`)

```env
# Required for local development
NEXT_PUBLIC_SUPABASE_URL=https://abcxyz123.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5...
```

### Production (Vercel)

Same variables, but with production Supabase project URLs/keys.

**Note**: `NEXT_PUBLIC_` prefix = safe to expose in frontend. Never commit `.env.local` to Git.

---

## Deployment Checklist

Before deploying to production:

- [ ] Run `npm run build` locally → no errors
- [ ] Run `npm run type-check` → no errors
- [ ] Test login on dev environment
- [ ] Test seat selection (verify no double-bookings)
- [ ] Test admin features (upload CSV, export CSV, lock guests)
- [ ] Verify all database indexes created (Supabase SQL Editor run)
- [ ] Create first admin user in Supabase
- [ ] Push code to GitHub main branch
- [ ] Follow [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel setup

---

## Common Development Issues

### Issue: "Module not found: @supabase/supabase-js"

**Solution**:
```bash
npm install
npm run dev
```

Reinstall dependencies after pulling new code.

### Issue: TypeScript errors on build

**Solution**:
```bash
npm run type-check
# Fix errors shown, then:
npm run build
```

### Issue: Env variables not loading

**Solution**:
- Verify `.env.local` exists in project root
- Restart dev server: `npm run dev`
- Don't put quotes around values: `URL=https://...` not `URL="https://..."`

### Issue: Supabase SQL migration fails

**Symptoms**: "Syntax error" in Supabase SQL Editor

**Solution**:
1. Ensure you copied the **entire file** (from `CREATE TABLE` to the end)
2. Check the migration file hasn't been modified
3. Try running individual CREATE statements first
4. Check Supabase project is in correct region

### Issue: Guest can't log in (404 or auth error)

**Solution**:
1. Check email + order_id exist in `invitations` table (Supabase Table Editor)
2. Verify email is correct (case-sensitive)
3. Check `auth.users` table exists and is populated (Supabase Auth tab)

---

## Next Year Setup (2027)

To reuse this system:

### Option 1: New Supabase Project (Recommended)
```bash
# 1. Create new Supabase project
# 2. Run migration SQL (same as Phase 2 above)
# 3. Create first admin user
# 4. Update Vercel env vars to point to new project
# 5. Deploy
```

### Option 2: Clear Existing Data (Reuse project)
```sql
-- Run in Supabase SQL Editor:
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

Then upload new CSV and deploy.

---

## Architecture Overview

For detailed architecture decisions and design, see [CLAUDE.md](CLAUDE.md).

Quick summary:
- **Frontend**: Next.js 14 + React + Tailwind
- **Backend**: Next.js API Routes (serverless)
- **Database**: Supabase PostgreSQL with RLS
- **Auth**: Email + Order ID credentials
- **Deployment**: Vercel + Supabase

---

## Support & Resources

- **Supabase Docs**: https://supabase.com/docs
- **Next.js Docs**: https://nextjs.org/docs
- **Vercel Docs**: https://vercel.com/docs
- **Architecture**: See [CLAUDE.md](CLAUDE.md)
- **Deployment**: See [DEPLOYMENT.md](DEPLOYMENT.md)

   - Each cell: "Table X: 7/10 seats"
   - Color code: green (space), yellow (1-2 vacant), red (full)

2. **Guest Management** (`/admin/guests`)
   - Table of all guests (name, email, dietary, alcohol, place card, seat)
   - Search by name/email
   - Filter by dietary requirement
   - Direct DB edits via Supabase dashboard for removals

3. **Invitations** (`/admin/invitations`)
   - CSV upload (name, email)
   - Track: pending vs sent
   - "Send Emails" button → bulk email to pending with magic links
   - Upload updated CSV → adds new, skips duplicates

4. **Export** (`/admin/export`)
   - "Download CSV" button
   - Format: name, email, dietary, dietary_other, alcohol, place_card_name, table_number, seat_number

5. **Lock In**
   - Button to freeze all guest choices
   - Prevents further edits (sets is_locked = true)
   - Confirmation modal

### Phase 6: API Routes (2-3 hours)
- `POST /api/guests/profile` - create/update guest info
- `GET /api/guests/profile` - get own guest record
- `GET /api/tables/available` - get table list with occupancy
- `POST /api/seats/select` - assign seat (with transaction)
- `POST /api/seats/unselect` - remove from seat
- `POST /api/invitations/upload` - CSV import
- `POST /api/invitations/send` - bulk email
- `GET /api/invitations/list` - for admin (status='pending' or 'sent')

### Phase 7: Testing & Deployment (2 hours)
- Test concurrent seat selection (race conditions)
- Test RLS policies
- Test CSV import with duplicates
- Deploy to Vercel
- Test production Supabase

---

## 💡 Key Implementation Notes

### Concurrent Seat Selection Safety
```typescript
// API should do this in transaction:
db.transaction(async (tx) => {
  // 1. Find seat and check it's unassigned
  const seat = await tx.seats.findUnique({ where: { id } })
  if (seat.guest_id !== null) throw new Error('Seat taken')
  
  // 2. Create guest record
  const guest = await tx.guests.create({ data: {...} })
  
  // 3. Update seat
  await tx.seats.update({ 
    where: { id },
    data: { guest_id: guest.id }
  })
})
```

### CSV Import Logic
```typescript
const data = parseCSV(file)
const rows = data.map(row => ({
  email: row.email,
  name: row.name,
  status: 'pending',
}))

// Upsert with conflict handling
await supabase.from('invitations')
  .upsert(rows, { onConflict: 'email' })
```

### Email Workflow
```typescript
// When admin clicks "Send Emails"
// 1. Get all status='pending'
// 2. Send Supabase email with magic link
// 3. Update status='sent'
// 4. Set invited_at timestamp

// Guest receives: "Click here to select your seat: [magic_link]"
// Magic link redirects to /auth/callback → /seating
```

---

## 🔒 Security Reminders

- ✅ RLS policies enforce user isolation
- ✅ Admin role checked via user_metadata.is_admin
- ✅ Magic links prevent password storage
- ✅ API routes should verify auth + role
- ⚠️ **TODO**: Add rate limiting on email sends
- ⚠️ **TODO**: Add CSRF protection on forms
- ⚠️ **TODO**: Validate CSV upload file size

---

## 📊 Database Diagram (Quick Reference)

```
invitations (CSV imports)
  ├── email (unique)
  ├── name
  ├── status (pending → sent → accepted)
  └── invited_at, first_access_at

tables (35 total)
  ├── table_number (1-35)
  └── max_seats (10)

seats (350 total)
  ├── table_id → tables.id
  ├── seat_number (1-10)
  └── guest_id → guests.id (nullable = unassigned)

guests (per user)
  ├── user_id → auth.users.id
  ├── name (from CSV)
  ├── place_card_name (guest input)
  ├── dietary_requirement (guest input)
  ├── dietary_other (guest input, optional)
  ├── alcohol_preference (guest input)
  └── seat_id → seats.id (nullable = unassigned)
```

---

## ❓ Questions Before Next Phase?

Are you ready to:
1. ✅ Run the database migration?
2. ✅ Create an admin user?
3. ✅ Test the login flow?

Once that's done, I can build **Phase 4: Guest Features** (seating dashboard).
