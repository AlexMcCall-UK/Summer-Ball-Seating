# Setup & Next Steps

## ✅ Completed

### Phase 1: Project Scaffolding
- [x] Next.js 14 project structure
- [x] TypeScript configuration
- [x] Tailwind CSS + shadcn/ui setup
- [x] Supabase client configuration
- [x] Environment variables setup

### Phase 2: Database Schema
- [x] SQL migration file created (`supabase/migrations/001_initial_schema.sql`)
- [x] Tables: invitations, tables, seats, guests
- [x] Foreign key relationships
- [x] Indexes for performance
- [x] RLS policies for security
- [x] Initial data seed (35 tables × 10 seats = 350 seats)
- [x] Updated timestamp triggers

### Phase 3: Authentication Foundation
- [x] Supabase client setup (`lib/supabase.ts`)
- [x] Auth utilities (`lib/auth.ts`)
- [x] TypeScript database types (`lib/types.ts`)
- [x] Magic link send function
- [x] Admin role checking
- [x] Login page (`/login`)
- [x] Auth callback handler (`/auth/callback`)

### Phase 4: Documentation
- [x] CLAUDE.md - comprehensive design doc
- [x] README.md - quick start guide
- [x] This file - setup & progress

---

## 🚀 Immediate Next Steps

### 1. Run Database Setup
```bash
# In Supabase dashboard:
# SQL Editor → New Query → Paste supabase/migrations/001_initial_schema.sql → Run
```

**Why**: Creates all tables, RLS policies, and seeds initial data.

### 2. Create Admin User
```bash
# In Supabase dashboard:
# Authentication → Users → Create user (or use existing)
# Click user → Raw User Meta Data → Add: { "is_admin": true }
```

**Why**: Allows admin to access dashboard and manage invites.

### 3. Install Dependencies & Run Dev Server
```bash
npm install
npm run dev
```

Test: http://localhost:3000 → should redirect to /login

### 4. Test Magic Link Flow (Manual)
```
1. Open http://localhost:3000
2. Enter your email
3. Check email for magic link
4. Click link → should redirect to /seating or /admin/dashboard (based on role)
```

---

## 📋 Build Order for Remaining Features

### Phase 4: Guest Features (3-4 hours)
1. **Guest Dashboard** (`/seating`)
   - Fetch all tables with seat counts
   - Display table grid
   - Show which tables still have seats

2. **Table Drill-Down**
   - Show individual seats in table
   - Highlight available vs occupied seats
   - Allow seat selection

3. **Seat Selection Form**
   - Dietary requirement (dropdown: Vegetarian, Vegan, Gluten-free, Pescatarian, None, Other)
   - Alcohol preference (dropdown: Alcoholic, Non-alcoholic)
   - Place card name (text input)
   - Submit button

4. **Confirmation & Status**
   - Show: "You're assigned to Table 5, Seat 3"
   - Quick actions: Change Seat, View Info
   - Confirm dietary/alcohol/place card name

### Phase 5: Admin Dashboard (4-5 hours)
1. **Admin Home** (`/admin/dashboard`)
   - Table occupancy grid (3x11 grid showing Table 1-35)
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
