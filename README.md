# Summer Ball Seating System

A secure, concurrent-safe seating assignment system for up to 350 guests at a charity event. Features email + order ID authentication, real-time seat selection with race condition prevention, admin dashboard for guest management, and CSV import/export functionality.

**Event**: May 8, 2026 @ 6pm | **Guests**: 350 people | **Capacity**: 35 tables × 10 seats

---

## ✨ Features

- **🔐 Secure Authentication**: Email + order confirmation ID (no passwords stored)
- **💺 Concurrent-Safe Seating**: PostgreSQL transactions prevent double-booking
- **🎯 Guest Dashboard**: Browse tables, select seats, manage dietary preferences & alcohol choices
- **👨‍💼 Admin Dashboard**: Manage CSV imports, lock/unlock seating, export guest data
- **📊 Real-time Occupancy**: See live seat availability across all tables
- **🔒 Row-Level Security**: Users see only their own data; admins see all
- **💰 Free Hosting**: Vercel + Supabase free tier (~$0/month)

---

## 🚀 Quick Start (5-10 minutes)

### Prerequisites
- Node.js 18+ & npm
- Git
- Supabase account (free tier)
- Vercel account (free tier) for deployment

### 1. Clone & Install

```bash
git clone <repository>
cd Summer-Ball-Seating
npm install
```

### 2. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) → **New Project**
2. Choose a name, password, region (pick closest to users)
3. Wait for initialization (~2 min)
4. Copy your **Project URL** and **Anon Key** (Settings → API Keys)

### 3. Set Up Database

1. In Supabase dashboard: **SQL Editor** → **New Query**
2. Copy entire contents of `supabase/migrations/001_initial_schema.sql`
3. Paste into the SQL editor
4. Click **Run** to execute
5. Wait for completion (creates 4 tables, 350 seats, RLS policies)

### 4. Create Admin User

1. In Supabase: **Authentication** → **Users** → **Add user**
2. Enter your email and password, click **Create user**
3. Click the new user row → expand **Raw User Meta Data**
4. Replace `{}` with: `{ "is_admin": true }`
5. Click **Update user**

### 5. Configure Environment Variables

Create `.env.local` in project root:

```env
NEXT_PUBLIC_SUPABASE_URL=<your_project_url_here>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your_anon_key_here>
```

*(Copy from Supabase → Settings → API Keys)*

### 6. Run Development Server

```bash
npm run dev
```

Open http://localhost:3000 → Login with your email + any order ID → Redirects to `/seating`

---

## 📋 Project Structure

```
Summer-Ball-Seating/
├── app/
│   ├── (auth)/                  # Login & auth pages
│   │   ├── login/page.tsx       # Email + Order ID login form
│   │   ├── callback/page.tsx    # Auth callback (legacy)
│   │   └── logout/page.tsx      # Logout page
│   ├── (guest)/                 # Guest-facing pages
│   │   └── seating/page.tsx     # Table & seat selection
│   ├── (admin)/                 # Admin-only pages
│   │   ├── dashboard/page.tsx   # Real-time occupancy overview
│   │   ├── guests/page.tsx      # Guest list & editor
│   │   ├── invitations/page.tsx # CSV import interface
│   │   ├── export/page.tsx      # Export guest data as CSV
│   │   └── admins/page.tsx      # Manage admin users
│   ├── api/                     # Next.js API routes
│   │   ├── auth/login/          # Authentication endpoint
│   │   ├── admin/               # Admin operations
│   │   │   ├── upload-invitations/
│   │   │   ├── manage-admins/
│   │   │   ├── lock-guests/
│   │   │   ├── create-auth-users/
│   │   │   ├── delete-data/
│   │   │   └── reserve-tables/
│   │   ├── guests/              # Guest operations
│   │   │   ├── profile/
│   │   │   ├── seat-info/
│   │   │   └── with-emails/
│   │   ├── seats/               # Seat operations
│   │   │   └── select/
│   │   └── tables/              # Table operations
│   │       ├── list/
│   │       └── guests/
│   ├── page.tsx                 # Home (redirects to /login)
│   ├── layout.tsx               # Root layout
│   └── globals.css              # Tailwind styles
├── lib/
│   ├── supabase.ts              # Supabase client
│   ├── auth.ts                  # Auth utilities
│   ├── types.ts                 # TypeScript types
│   ├── rateLimit.ts             # Rate limiting
│   └── [other utilities]
├── components/
│   ├── AdminNav.tsx             # Admin navigation
│   └── [UI components]
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql  # Database schema & RLS
├── .env.local                   # ⚠️ Never commit: Supabase keys
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── CLAUDE.md                    # Architecture & design decisions
├── SETUP.md                     # Historical build notes
├── DEPLOYMENT.md                # Vercel & production deployment
└── README.md                    # This file
```

---

## 🗄️ Database Schema

### Tables Overview

| Table | Purpose | Key Columns |
|-------|---------|------------|
| **invitations** | Guest invitations from CSV import | `order_id`, `email`, `student_name`, `quantity` |
| **tables** | Seating tables (1-35) | `table_number`, `max_seats`, `is_reserved` |
| **seats** | Individual seats (350 total) | `table_id`, `seat_number`, `guest_id`, `assigned_at` |
| **guests** | Guest profile data | `user_id`, `name`, `place_card_name`, `dietary_requirement`, `alcohol_preference` |
| **auth.users** | Supabase managed users | `id`, `email`, `user_metadata` (includes `is_admin`) |

### Entity Relationships

```
auth.users (Supabase)
    ↓
guests (user_id FK)
    ↓
seats (guest_id FK)
    ↓
tables

invitations (standalone, no FK)
```

### Row-Level Security (RLS) Policies

- **guests**: Users see/edit own record; admins see all
- **seats**: All read; only admins write
- **tables**: All read; no writes
- **invitations**: Admins only

---

## 🔐 Authentication Flow

### Guest Sign-in
1. Guest visits `/login`
2. Enters **email** + **order confirmation ID**
3. System queries `invitations` table for match
4. If valid: Creates/updates session, redirects to `/seating`
5. Guest selects seat, fills dietary/alcohol preferences, clicks confirm

### Admin Sign-in
1. Admin enters **email** + **order ID** at login
2. System checks if `auth.users.user_metadata.is_admin === true`
3. If admin: Redirected to `/admin/dashboard`
4. If guest: Redirected to `/seating`

### Creating First Admin User
*Programmatic setup not yet automated; use Supabase dashboard:*
1. **Authentication** → **Users** → Add user manually OR use existing
2. Click the user row
3. Scroll to **Raw User Meta Data** → Click "edit"
4. Enter: `{ "is_admin": true }`
5. Click **Update user**

After first admin exists, can use `/admin/admins` page to add more admins.

---

## 📊 Admin Workflows

### Import Guests from CSV

**CSV Format** (comma-separated):
```csv
order_id,email,student_name,student_id,quantity,purchase_date
1234abcd,john@example.com,John Smith,STU123,1,2025-01-15
5678efgh,jane@example.com,Jane Doe,STU124,1,2025-01-15
```

**Steps**:
1. Navigate to `/admin/invitations`
2. Click "Choose File" → select CSV
3. Click "Upload" → system parses and inserts into `invitations` table
4. Duplicate emails are skipped
5. Guests can now log in with their email + order_id

### Lock Seating & Export Data

1. When seating window closes: `/admin/dashboard` → Click **"Lock In"** button
   - Sets `guests.is_locked = true` for all guests
   - Prevents further seat changes
2. To export guest data: `/admin/export`
   - Downloads CSV with all guest info (name, table, seat, dietary, alcohol)
   - Use for place cards, catering, seating charts

### View Real-time Occupancy

- `/admin/dashboard`: Shows all 35 tables with live seat counts (e.g., "7/10 filled")
- Green = available seats; Red = full tables
- Click table to see individual seat assignments

---

## 🛠️ Development

### Build & Type Check

```bash
# Full TypeScript check
npm run type-check

# Build production bundle
npm run build

# Run production server locally
npm start
```

### Environment Variables

| Variable | Source | Purpose |
|----------|--------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Settings → API | Anonymous public key (safe to expose) |

**Note**: `NEXT_PUBLIC_*` prefix = safe to expose in frontend code. Never commit `.env.local`!

---

## 🚢 Deployment to Vercel

See [DEPLOYMENT.md](DEPLOYMENT.md) for complete step-by-step instructions.

**Quick Summary**:
1. Push code to GitHub
2. Connect repo to Vercel
3. Add environment variables (same as `.env.local`)
4. Deploy with one click
5. Supabase automatically connects

---

## 🐛 Troubleshooting

### "Supabase environment variables not found"
- Check `.env.local` exists in project root
- Verify `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set
- Restart dev server: `npm run dev`

### "Invalid order ID or email"
- Verify email & order ID exist in Supabase `invitations` table
- Check spelling (case-sensitive for order IDs)
- Admin can manually add invitations via `/admin/invitations` CSV upload

### "403 Forbidden" errors
- RLS policies are working as intended; check user has correct permissions
- Admins need `is_admin: true` in Supabase user metadata
- Guests see only their own guest record

### "Seats already taken" when selecting
- Race condition prevention is working—another guest grabbed the seat
- Guest should refresh and try a different seat
- Admin can reassign via `/admin/guests`

### "Admin dashboard not loading"
- Verify logged-in user has `is_admin: true` in metadata
- Check browser console for errors
- Ensure Supabase auth session is valid

---

## 📚 Architecture & Design

See [CLAUDE.md](CLAUDE.md) for:
- Complete architecture overview
- Security model & RLS policies
- Database design decisions
- Event details & requirements

---

## 📞 Support & Next Steps

For **2026 Event**:
1. ✅ All core features complete (seating, admin, CSV import)
2. Test with 30-40 concurrent users before May 8
3. Monitor Vercel & Supabase dashboards day-of event
4. Have admin access ready (phone, laptop) for live troubleshooting

For **Future Events** (e.g., 2027):
1. Duplicate this repo
2. Update event date in code
3. Create new Supabase project
4. Re-run SQL migration on new database
5. Update Vercel deployment (or reuse same project with new env vars)

---

## 📄 License

Internal project for Summer Ball 2026. Not for public distribution.