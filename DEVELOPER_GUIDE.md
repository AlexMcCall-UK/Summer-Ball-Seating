# Developer Guide

Complete guide for developers who need to understand, modify, or extend the Summer Ball Seating System codebase.

---

## Project Overview

**Tech Stack**:
- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes (serverless)
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Custom email + order ID flow
- **Hosting**: Vercel (frontend + backend)

**Architecture**: Client sends requests to Next.js API routes → routes query Supabase with user's session context → RLS policies enforce security.

---

## Getting Started

### 1. Clone & Install

```bash
git clone <repo>
cd Summer-Ball-Seating
npm install
```

### 2. Set Up Environment

```bash
# Copy env template
cp .env.example .env.local  # if .env.example exists
# OR manually create .env.local with:
# NEXT_PUBLIC_SUPABASE_URL=
# NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

### 3. Run Dev Server

```bash
npm run dev
# Open http://localhost:3000
```

### 4. Type Check Before Committing

```bash
npm run type-check
```

---

## Project Structure & File Organization

### Pages (App Router)

```
app/
├── (auth)/
│   ├── login/page.tsx            # Email + Order ID form
│   ├── callback/page.tsx         # Legacy auth callback (unused)
│   └── logout/page.tsx           # Logout handler
│
├── (guest)/
│   ├── seating/page.tsx          # Main guest interface
│   │   └── Guest views tables, selects seat, fills profile form
│   └── [Other guest pages - expansion area]
│
├── (admin)/
│   ├── dashboard/page.tsx        # Real-time occupancy overview
│   ├── guests/page.tsx           # View & edit guest profiles
│   ├── invitations/page.tsx      # CSV import interface
│   ├── export/page.tsx           # Export guest data
│   └── admins/page.tsx           # Admin user management
│
├── api/
│   ├── auth/login/route.ts       # POST - authenticate with email + order ID
│   │
│   ├── guests/
│   │   ├── profile/route.ts      # GET/PATCH guest info
│   │   ├── seat-info/route.ts    # GET seat details
│   │   └── with-emails/route.ts  # GET guest list with emails (admin)
│   │
│   ├── seats/
│   │   └── select/route.ts       # POST - assign guest to seat
│   │
│   ├── tables/
│   │   ├── list/route.ts         # GET all tables with occupancy
│   │   └── guests/route.ts       # GET guests for a table
│   │
│   └── admin/
│       ├── upload-invitations/   # POST CSV import
│       ├── lock-guests/route.ts  # POST lock all guests
│       ├── manage-admins/route.ts # GET/POST admin operations
│       ├── create-auth-users/    # [Internal]
│       ├── delete-data/route.ts  # DELETE all test data
│       └── reserve-tables/route.ts # Reserve entire tables
│
├── page.tsx                       # Home (redirects to /login)
├── layout.tsx                     # Root layout
└── globals.css                    # Tailwind styles
```

### Libraries & Utilities

```
lib/
├── supabase.ts          # Supabase client singleton
├── auth.ts              # Auth helpers (verifyOrderCredentials, etc.)
├── types.ts             # TypeScript interfaces (Invitations, Guest, etc.)
├── rateLimit.ts         # Rate limiting middleware
└── [future: csv.ts, email.ts, etc.]
```

### Components

```
components/
├── AdminNav.tsx         # Navigation for admin pages
└── [future: GuestForm, SeatGrid, etc.]
```

### Configuration

```
tailwind.config.ts      # Tailwind CSS config
tsconfig.json          # TypeScript config
next.config.mjs        # Next.js config
package.json           # Dependencies
```

---

## Authentication Flow (Custom Credentials)

### How It Works

1. **Frontend**: User submits `email` + `order_id` at `/login`
2. **API** (`POST /api/auth/login`):
   - Queries `invitations` table: `WHERE email = ? AND order_id = ?`
   - If no match → return 401 Unauthorized
   - If match → create/update Supabase auth user
   - Set `is_admin` flag in `user_metadata` (hardcoded by admin)
   - Return session tokens
3. **Frontend**: Store session, redirect to `/seating` or `/admin/dashboard`
4. **Subsequent Requests**: Include session token in headers
5. **Supabase RLS**: Verify user can access their own guest record

### Key Files

- `app/(auth)/login/page.tsx` - Frontend form
- `app/api/auth/login/route.ts` - Authentication logic
- `lib/auth.ts` - Helper function `verifyOrderCredentials()`
- `lib/supabase.ts` - Supabase client setup

### Modifying Auth (Advanced)

To switch back to magic links or add TOTP:

1. Update `app/(auth)/login/page.tsx` UI
2. Add new endpoint in `app/api/auth/[method]/route.ts`
3. Update `lib/auth.ts` helper function
4. Test with dummy data in dev Supabase

---

## API Endpoints - How They Work

Each API route follows this pattern:

```typescript
// app/api/[section]/[action]/route.ts

import { supabase } from '@/lib/supabase'

export async function POST(request: Request) {
  const { /* extract data from request */ } = await request.json()

  // 1. Get authenticated user
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return new Response('Unauthorized', { status: 401 })

  // 2. Query/modify database (RLS policies apply automatically)
  const { data, error } = await supabase
    .from('table_name')
    .select('*')
    .eq('user_id', session.user.id)

  if (error) return new Response(error.message, { status: 400 })

  // 3. Return response
  return new Response(JSON.stringify(data), { status: 200 })
}
```

### Key Points

- **Session Context**: Every API route should get `supabase.auth.getSession()`
- **RLS**:  Database queries automatically filter based on `session.user.id`
- **Admin Checks**: Check `session.user.user_metadata?.is_admin`
- **Error Handling**: Always return appropriate HTTP status codes

### Example: Adding New Endpoint

To add `/api/guests/dietary-summary` (list all dietary needs):

```typescript
// app/api/guests/dietary-summary/route.ts

import { supabase } from '@/lib/supabase'

export async function GET(request: Request) {
  // Get user & verify admin
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user.user_metadata?.is_admin) {
    return new Response('Forbidden', { status: 403 })
  }

  // Query: group by dietary requirement
  const { data, error } = await supabase
    .from('guests')
    .select('dietary_requirement, count(*) as count', { count: 'exact' })
    .group_by('dietary_requirement')

  if (error) return new Response(error.message, { status: 500 })

  return new Response(JSON.stringify(data), { status: 200 })
}
```

---

## Database Schema & Relationships

### Tables & Foreign Keys

```
auth.users (Supabase managed)
  ├── (1) ──→ guests (via user_id)
  │           └── (1) ──→ seats (via seat_id)
  │                        └── (N) ──→ tables (via table_id)
  │
invitations (standalone CSV imports)
```

### RLS Policies

- **guests**: Users SELECT/UPDATE own; admins SELECT all
- **seats**: All SELECT; admins only UPDATE/DELETE
- **tables**: All SELECT; no writes
- **invitations**: Admins only
- **auth.users**: Supabase handles; we check `is_admin` flag

### Key Constraints

- `UNIQUE(table_id, seat_number)` on seats → only one seat per location
- `UNIQUE(user_id)` on guests → each user has one guest record
- `UNIQUE(guest_id)` on seats (partial) → each guest can't be in 2 seats

---

## Common Development Tasks

### Add a New Guest Form Field

**Step 1**: Update database schema
```sql
-- In Supabase SQL Editor:
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS favorite_color TEXT;
```

**Step 2**: Update TypeScript type
```typescript
// lib/types.ts
export interface Guest {
  // ... existing fields
  favorite_color?: string | null
}
```

**Step 3**: Update frontend form
```typescript
// app/(guest)/seating/page.tsx
const [favoriteColor, setFavoriteColor] = useState('')

// Add to form JSX:
<input 
  value={favoriteColor}
  onChange={(e) => setFavoriteColor(e.target.value)}
  placeholder="Favorite Color"
/>
```

**Step 4**: Update API endpoint
```typescript
// app/api/guests/profile/route.ts
const { favorite_color } = await request.json()

const { data, error } = await supabase
  .from('guests')
  .update({ favorite_color })
  .eq('user_id', session.user.id)
```

### Add a New Admin Feature

**Step 1**: Create page
```typescript
// app/(admin)/reports/page.tsx
'use client'
import { useEffect, useState } from 'react'

export default function ReportsPage() {
  const [data, setData] = useState(null)

  useEffect(() => {
    const fetchData = async () => {
      const res = await fetch('/api/admin/reports')
      const json = await res.json()
      setData(json)
    }
    fetchData()
  }, [])

  return <div>{/* Display data */}</div>
}
```

**Step 2**: Create API endpoint
```typescript
// app/api/admin/reports/route.ts
import { supabase } from '@/lib/supabase'

export async function GET() {
  const { data: { session } } = await supabase.auth.getSession()
  
  if (!session?.user.user_metadata?.is_admin) {
    return new Response('Forbidden', { status: 403 })
  }

  const { data } = await supabase
    .from('guests')
    .select('*')

  return new Response(JSON.stringify(data), { status: 200 })
}
```

**Step 3**: Add navigation link
```typescript
// components/AdminNav.tsx
<Link href="/admin/reports">Reports</Link>
```

### Fix a Race Condition in Seat Selection

The seat assignment uses optimistic locking. In `app/api/seats/select/route.ts`:

```typescript
// Current approach: try to update, check if row actually changed
const { data, error } = await supabase
  .from('seats')
  .update({ guest_id: guestId })
  .eq('id', seatId)
  .eq('guest_id', null)  // Only update if still empty
  .select()

if (!data || data.length === 0) {
  // Another guest grabbed it first
  return new Response('Seat already taken', { status: 409 })
}
```

This prevents double-booking by ensuring the seat is still empty when we assign it.

### Add Logging/Debugging

```typescript
// In any API route:
console.log('Guest selected seat:', { guestId, seatId, timestamp: new Date() })

// Will appear in:
// - Vercel Logs (production)
// - Terminal output (local dev)
// - Browser DevTools Console (if triggered from client)
```

---

## Environment Variables

### For Development

Create `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<dev_key>
```

### For Production (Vercel)

Set in Vercel Project Settings → Environment Variables:
```
NEXT_PUBLIC_SUPABASE_URL=<prod_url>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<prod_key>
```

**Note**: Any variable starting with `NEXT_PUBLIC_` is exposed to the browser. Never put secrets there!

Future variables might include:
- `SUPABASE_SERVICE_KEY` (server-only, for admin operations)
- `EMAIL_API_KEY` (for Resend or SendGrid)

---

## Testing

### Manual Testing Checklist

```bash
# Type safety
npm run type-check

# Build verification
npm run build

# Before committing
git diff --name-only  # See what changed
npm run lint          # Check code style (if configured)
```

### Testing Seat Selection (Concurrency)

```javascript
// In browser DevTools console:
// Simulate 10 guests trying to book seat simultaneously

async function stressTest() {
  const promises = []
  for (let i = 0; i < 10; i++) {
    promises.push(
      fetch('/api/seats/select', {
        method: 'POST',
        body: JSON.stringify({ seatId: 'same-seat-uuid' })
      })
    )
  }
  const results = await Promise.all(promises)
  console.log('Results:', results.map(r => r.status))
  // Should see: [200, 409, 409, 409, ...] (only 1 succeeds)
}

stressTest()
```

---

## Performance Optimization

### Client-Side

```typescript
// ✅ Good: Cache table list (changes rarely)
const [tables, setTables] = useState(null)

useEffect(() => {
  if (!tables) fetchTables()
}, [])

// ✅ Good: Debounce form input
const [searchTerm, setSearchTerm] = useState('')
const [results, setResults] = useState([])

useEffect(() => {
  const timer = setTimeout(() => {
    // Only search after 500ms of no typing
    fetch(`/api/search?q=${searchTerm}`)
  }, 500)
  return () => clearTimeout(timer)
}, [searchTerm])
```

### Database

```sql
-- Add indexes for frequently queried columns
CREATE INDEX idx_guests_created ON public.guests(created_at DESC);
CREATE INDEX idx_seats_table_guest ON public.seats(table_id, guest_id);

-- View slow queries (Supabase Pro plan)
SELECT query, mean_exec_time FROM pg_stat_statements 
ORDER BY mean_exec_time DESC LIMIT 10;
```

---

## Deployment & CI/CD

### Local → GitHub

```bash
git add .
git commit -m "Feature: add X"
git push origin main
```

### GitHub → Vercel

- Vercel watches `main` branch
- Automatically builds on push
- Tests pass → deploys to production
- Set up GitHub branch protection if desired

---

## Debugging Common Issues

### "Module not found" error

```bash
npm install
npm run dev
```

### TypeScript errors on build

```bash
npm run type-check
# Fix errors shown, then retry build
npm run build
```

### Supabase connection issues

Check `.env.local` variables:
```bash
# Verify these exist and are not empty:
echo $NEXT_PUBLIC_SUPABASE_URL
echo $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

### API returning 403 Forbidden

Check RLS policies:
```sql
-- In Supabase SQL Editor:
SELECT * FROM pg_policies WHERE tablename = 'guests';

-- Verify policy matches your SELECT query:
-- Policy should allow: user.id = row.user_id OR user is admin
```

---

## Code Style & Best Practices

### File Naming
- Pages: `page.tsx` (not `index.tsx`)
- Routes: `route.ts` (not `index.ts`)
- Components: PascalCase (`SeatGrid.tsx`)
- Utils: camelCase (`seatAssignment.ts`)

### TypeScript
- Always type function parameters and returns
- Use interfaces for database shapes (in `lib/types.ts`)
- Avoid `any` type

### React
- Use `'use client'` at top of client components
- Keep components small and focused
- Extract hooks for reusable logic

### API Routes
- Always check `session` for authentication
- Return appropriate HTTP status codes
- Catch and log errors

---

## Future Enhancement Ideas

- [ ] Real-time seat updates (Supabase Realtime)
- [ ] Email confirmations (Resend or SendGrid)
- [ ] Dietary restrictions export (format for catering)
- [ ] QR code check-in at door
- [ ] Mobile app (React Native)
- [ ] Seating chart visualization (Canvas/D3)
- [ ] Analytics dashboard (Vercel Analytics)
- [ ] Table assignment algorithm (optimize by preference)

---

## Resources

- **Next.js Docs**: https://nextjs.org/docs
- **Supabase Docs**: https://supabase.com/docs
- **TypeScript Handbook**: https://www.typescriptlang.org/docs/
- **Tailwind CSS**: https://tailwindcss.com/docs
- **PostgreSQL Docs**: https://www.postgresql.org/docs/

---

## Getting Help

1. Check existing documentation (README.md, CLAUDE.md, etc.)
2. Search GitHub Issues for similar problems
3. Review database logs in Supabase dashboard
4. Check browser DevTools Console for client errors
5. Review Vercel deployment logs for server errors

**Question about architecture?** → See [CLAUDE.md](CLAUDE.md)
**Question about setup?** → See [SETUP.md](SETUP.md) or [DEPLOYMENT.md](DEPLOYMENT.md)
**Question about database?** → See [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md)
