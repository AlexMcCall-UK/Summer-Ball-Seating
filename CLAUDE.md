# Summer Ball Seating System – Design & Requirements

## Project Overview
A secure, concurrent-safe seating assignment system for 350 guests at a charity ball (35 tables × 10 seats). Guests select their seats with dietary preferences; admin manages invitations and exports guest data.

## Event Details
- **Event**: May 8, 2026 @ 6pm
- **Guests**: 350 people
- **Seating**: 35 tables × 10 seats
- **Peak concurrent users**: 30-40

---

## Functional Requirements

### Guest Features
1. **Authentication**: Magic link sign-up/sign-in (Supabase Auth)
2. **Browse tables**: See all tables with occupancy (e.g., 7/10 seats filled)
3. **Select seat**: Choose available seat from a table
4. **Fill info**: Place card name, dietary requirement (with "Other" free text), alcohol preference
5. **Manage seat**: Unassign themselves, reassign to different seat (until lockout)
6. **Editing window**: Until admin-set date/time OR admin presses "lock in" button

### Admin Features
1. **Authentication**: Magic link + admin role verification
2. **Dashboard**: View all tables with real-time occupancy
3. **Guest list**: See all guest info (name, email, dietary, alcohol, place card name)
4. **CSV import**: Upload list of ticketholders (name, email)
5. **Update CSV**: Re-upload with new ticketholders; skip duplicates
6. **Bulk emails**: Manual "Send Emails" button → sends to all status='pending'
7. **Lock in**: Button to freeze all guest choices (prevent further edits)
8. **Export**: CSV of all guest info for catering/place cards
9. **Direct DB access**: Can use Supabase dashboard to edit/remove guests

---

## Non-Functional Requirements

| Requirement | Solution |
|-------------|----------|
| **Data integrity** | PostgreSQL transactions, optimistic locking on seat assignment |
| **Concurrency** | Supabase RLS policies, indexed queries, transactional seat checks |
| **Security** | RLS: users see only own record; admins see all. Magic links prevent stored credentials. |
| **Performance** | Client-side caching of static table data, debounced seat selection |
| **Cost** | Vercel + Supabase free tier (~$0/month) |
| **Deployment** | Vercel CI/CD, Supabase hosted PostgreSQL |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 14, React, TypeScript, Tailwind CSS, shadcn/ui |
| **Backend** | Next.js API Routes (serverless) |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Supabase Auth (magic links) |
| **Email** | Supabase email service (custom SMTP) |
| **Hosting** | Vercel (static + serverless) |

---

## Database Schema

### Tables

**auth.users** (Supabase managed)
- `id` (UUID)
- `email` (unique)
- `user_metadata` → `is_admin` (boolean)

**public.invitations**
- `id` (UUID, PK)
- `email` (text, unique)
- `status` ('pending' | 'sent' | 'accepted')
- `invited_at` (timestamp)
- `first_access_at` (timestamp, nullable)

**public.guests**
- `id` (UUID, PK)
- `user_id` (UUID, FK → auth.users)
- `name` (text)
- `place_card_name` (text)
- `dietary_requirement` (text)
- `dietary_other` (text, nullable)
- `alcohol_preference` ('alcoholic' | 'non-alcoholic')
- `seat_id` (UUID, FK → seats, nullable) – can be unassigned
- `created_at` (timestamp)
- `updated_at` (timestamp)
- `is_locked` (boolean, default false) – locked in by admin

**public.tables**
- `id` (UUID, PK)
- `table_number` (int, 1-35, unique)
- `max_seats` (int, default 10)
- `created_at` (timestamp)

**public.seats**
- `id` (UUID, PK)
- `table_id` (UUID, FK → tables)
- `seat_number` (int, 1-10)
- `guest_id` (UUID, FK → guests, nullable)
- `assigned_at` (timestamp, nullable)
- Constraint: `UNIQUE(table_id, seat_number)` – one seat per table/number

---

## Key Design Decisions

1. **Magic links over passwords** → Simpler, more secure, no password storage
2. **Seat model separate from guest** → Allows guests to unassign/reassign flexibly
3. **Optimistic locking** → Prevent race conditions on concurrent seat selection
4. **Admin role in user_metadata** → Leverages Supabase Auth, no separate admin table
5. **Invitations table** → Tracks who received invite, enables re-send without duplication
6. **is_locked flag** → Admin can freeze all guests after selections close
7. **CSV import workflow** → Flexible: upload anytime, send emails manually

---

## Email Workflow

1. Admin uploads CSV (name, email) → inserts into `invitations` table (status='pending')
2. Duplicate emails skipped on re-upload
3. admin clicks "Send Emails" button → updates `status='sent'`, sends magic link via Supabase email
4. Guest clicks link in email → auto-authenticated, redirected to `/seating`
5. Guest creates account or logs in → redirected to seat selection

---

## Security Model (RLS Policies)

| Table | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| **guests** | User sees own; Admin sees all | User inserts own; Admin any | User updates own; Admin any | Admin only |
| **seats** | All can read | None | Admin only | Admin only |
| **tables** | All can read | None | None | None |
| **invitations** | Admin only | Admin via API | Admin only | Admin only |
| **invitations_sent** | Admin only | None | Admin only (mark sent) | None |

---

## Deployment Checklist

- [ ] Supabase: Database schema created + RLS policies tested
- [ ] Supabase: Email configured with custom SMTP
- [ ] Vercel: GitHub connected, env vars set
- [ ] Next.js: `npm run build` succeeds
- [ ] Testing: Concurrent seat selection (simulate 30-40 users)
- [ ] Testing: Admin CSV import + bulk email
- [ ] Go live: Verify production Supabase connection

---

## File Structure

```
Summer-Ball-Seating/
├── app/
│   ├── page.tsx                 # Landing / redirect
│   ├── layout.tsx               # Root layout
│   ├── (auth)/
│   │   ├── login/page.tsx        # Magic link request
│   │   └── callback/page.tsx     # Magic link handler
│   ├── (guest)/
│   │   ├── seating/page.tsx      # Seat selection interface
│   │   ├── status/page.tsx       # Confirmation page
│   │   └── dashboard/page.tsx    # Guest view of their seat
│   ├── (admin)/
│   │   ├── dashboard/page.tsx    # Admin main dashboard
│   │   ├── invitations/page.tsx  # CSV upload + send emails
│   │   ├── guests/page.tsx       # Guest list view
│   │   └── export/page.tsx       # Export CSV
│   └── api/
│       ├── auth/[...auth]/       # Supabase Auth
│       ├── seats/
│       │   ├── available/        # GET available seats
│       │   ├── select/           # POST assign seat (transactional)
│       │   └── unselect/         # DELETE unassign seat
│       ├── guests/
│       │   ├── profile/          # GET/PATCH guest info
│       │   └── list/             # GET all guests (admin only)
│       ├── invitations/
│       │   ├── upload/           # POST CSV import
│       │   ├── send/             # POST send pending emails
│       │   └── list/             # GET invitations (admin only)
│       └── tables/
│           └── list/            # GET all tables with occupancy
├── lib/
│   ├── supabase.ts              # Supabase client + config
│   ├── auth.ts                  # Auth helpers (magic link, role check)
│   ├── email.ts                 # Email template + send
│   ├── csv.ts                   # CSV parsing/validation
│   └── api.ts                   # Shared API utilities
├── components/
│   ├── SeatSelector.tsx         # Interactive seat grid
│   ├── GuestForm.tsx            # Dietary/alcohol/name form
│   ├── Confetti.tsx             # Confirmation animation
│   ├── AdminTableOverview.tsx   # Dashboard table list
│   ├── GuestListTable.tsx       # Admin guest list
│   └── ui/                      # shadcn/ui components
├── types/
│   └── database.ts              # Generated Supabase types
├── .env.local                   # Supabase URL + publishable key
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── README.md
```

---

## Next Steps

1. ✅ Create Next.js 14 project structure
2. ✅ Set up Supabase database schema + RLS
3. ⬜ Build auth flow (magic link sign-up/login)
4. ⬜ Implement guest UI (seating, form, status)
5. ⬜ Build admin dashboard + CSV import
6. ⬜ Test concurrent seat selection
7. ⬜ Deploy to Vercel + Supabase production
