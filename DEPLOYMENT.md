# Deployment Guide: Vercel + Supabase

Complete step-by-step instructions to deploy the Summer Ball Seating System to production on Vercel with Supabase backend.

---

## Estimated Time: 20-30 minutes

### Prerequisites
- GitHub account with this repo
- Supabase account (production instance)
- Vercel account (free tier works)
- Admin access to your team's accounts

---

## Phase 1: Supabase Setup (Production)

### Step 1.1: Create Production Supabase Project

1. Log in to [Supabase Dashboard](https://app.supabase.com)
2. Click **New Project** (or select organization)
3. **Project name**: `summer-ball-seating-2026` (or similar)
4. **Database password**: Create strong password (save this!)
5. **Region**: Choose closest to your users (or US-East if unsure)
6. Click **Create new project** → Wait 2-3 minutes for initialization

### Step 1.2: Get Production URL & Keys

1. Once initialized, go to **Settings** → **API**
2. Copy the following (you'll need them for Vercel):
   - **Project URL** (labeled as URL)
   - **Project Anon Key** (labeled "public")
3. Store these in a secure note (1Password, LastPass, etc.)

### Step 1.3: Initialize Database Schema

1. In Supabase: **SQL Editor** (left sidebar) → **New Query**
2. Open the file `supabase/migrations/001_initial_schema.sql` in your editor
3. **Copy the entire contents** (⌘C or Ctrl+C)
4. Paste into Supabase SQL Editor
5. Click the **Run button** (▶️ icon) in bottom right
6. ✅ Wait for success message ("Query executed successfully")
7. You should see output confirming:
   - Tables created: `public.invitations`, `public.tables`, `public.seats`, `public.guests`
   - 35 tables created, 350 seats initialized
   - RLS policies enabled

### Step 1.4: Enable Real-time for Seats (Optional but Recommended)

Skip this if you don't need live seat updates.

1. In Supabase: **Database** → **Publications** (left sidebar)
2. Click the `realtime` publication (or create if not shown)
3. Under "Realtime toggle", enable:
   - `public.seats`
   - `public.guests`
   - `public.tables`
4. This enables live updates when seats change

### Step 1.5: Create First Admin User

1. In Supabase: **Authentication** → **Users**
2. Click **Add user** (top right)
3. **Email**: Your admin email
4. **Password**: Temporary password (guests will use email + order ID)
5. Click **Create user**
6. Click on the new user row to expand
7. Find **Raw User Meta Data** section
8. Click the **{}** → Edit
9. Replace with:
   ```json
   {
     "is_admin": true
   }
   ```
10. Click **Update user**

**Note**: First admin must be created manually. After that, use `/admin/admins` page to add more.

### Step 1.6: Test Supabase Setup Locally

Before deploying, verify your local environment works:

```bash
# Update .env.local with Supabase production keys
# NEXT_PUBLIC_SUPABASE_URL=<production_project_url>
# NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<production_anon_key>

npm run dev
# Visit http://localhost:3000
# Try to log in with your admin email + any order ID
```

If login works, Supabase is correctly configured. Stop dev server.

---

## Phase 2: GitHub Setup

### Step 2.1: Ensure Code is on GitHub

```bash
# If not already done:
git remote add origin https://github.com/YOUR-USERNAME/Summer-Ball-Seating.git
git branch -M main
git push -u origin main
```

Make sure your code is pushed and `.env.local` is **NOT** committed (add to `.gitignore`):

```bash
# Check .gitignore
cat .gitignore | grep env
# Should output: .env.local
```

---

## Phase 3: Vercel Deployment

### Step 3.1: Connect GitHub to Vercel

1. Log in to [Vercel Dashboard](https://vercel.com)
2. Click **Add New** → **Project**
3. Under "Import Git Repository", click **Continue**
4. Search for your GitHub repo: `Summer-Ball-Seating`
5. Click **Import**

### Step 3.2: Configure Environment Variables

On the Vercel import screen (before clicking Deploy):

1. Under **Environment Variables**, click **Add**
2. Add both variables:
   - **Name**: `NEXT_PUBLIC_SUPABASE_URL`
     **Value**: `<production_project_url>` (from Step 1.2)
   - **Name**: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
     **Value**: `<production_anon_key>` (from Step 1.2)
3. Make sure both are selected (checkmark ✓)
4. Click **Deploy** (bottom right)

**Wait 3-5 minutes** while Vercel builds and deploys.

### Step 3.3: Verify Deployment

1. Vercel shows "Congratulations! Your project has been successfully deployed"
2. Click **Visit** or go to the URL provided (e.g., `summer-ball-seating-prod.vercel.app`)
3. Should redirect to `/login`
4. Test login with admin email + any order ID
5. Should land on `/seating` page

### Step 3.4: Custom Domain (Optional)

To use a custom domain (e.g., `seating.summerball.com`):

1. In Vercel Project → **Settings** → **Domains**
2. Click **Add**
3. Enter domain name
4. Follow DNS setup instructions (varies by registrar)
5. Wait for verification (5-60 min depending on DNS propagation)

---

## Phase 4: Pre-Event Testing

### Test Checklist

- [ ] Production URL is accessible
- [ ] Login works (email + order ID)
- [ ] Admin can access `/admin/dashboard`
- [ ] Admin can upload CSV to `/admin/invitations`
- [ ] Guest can select a seat
- [ ] Multiple concurrent users don't double-book seats
- [ ] Export CSV works from `/admin/export`

### Load Testing (Simulate 30-40 Users)

Before May 8, test with load simulation:

```bash
# Simple load test using Apache Bench (macOS has this built-in)
ab -n 100 -c 20 https://your-vercel-url.vercel.app/login

# Or use k6 (JavaScript-based load testing)
npm install -g k6
# Create k6/script.js with load test...
k6 run k6/script.js
```

Monitor Supabase and Vercel dashboards during test:
- **Supabase Realtime**: Check active connections
- **Vercel Analytics**: Check request rate & response times
- Look for errors in console

---

## Phase 5: Day-of-Event Checklist

### Morning Of

- [ ] Test login on production URL
- [ ] Verify admin dashboard loads
- [ ] Check seat availability shows all 350 seats
- [ ] Vercel & Supabase dashboards both responding

### Recommended: Set Up Monitoring

Add alerts to be notified of issues:

**Vercel Alerts**:
1. Go to Vercel Project → **Settings** → **Alerts**
2. Add alert for:
   - High error rate (> 5%)
   - Long response times (> 2 sec)

**Supabase Alerts** (if available on your plan):
1. Go to Supabase → **Alerts**
2. Monitor database connection pool
3. Watch for auth errors

### Live Troubleshooting

**If seats aren't loading**:
- Check Supabase dashboard → Logs tab for SQL errors
- Verify internet connection & CDN status
- Check browser console for 403/500 errors

**If login fails**:
- Verify invitations are in `invitations` table
- Check user has proper permissions (RLS policies)
- Review auth logs in Supabase → Auth → Logs

**If guests can't assign seats**:
- Check for concurrent seat conflicts
- Review Supabase Real-time status
- Look at database performance (Supabase → Logs)

**If multiple admins needed**:
- Use `/admin/admins` page to add new admins
- Admins must log in first with email + order ID in invitations table

---

## Phase 6: Post-Event

### Data Export

1. Go to `/admin/export` on production
2. Download final CSV of all guests with seat assignments
3. Save to backup storage (S3, Google Drive, etc.)

### Archive Supabase Project

Keep the Supabase project for historical records (you may need data later):

1. Go to Supabase Dashboard
2. Keep project in "active" state (or archive if not needed for 2027)
3. Disable email sending if you activated it (Settings → Email Templates)

### Keep Vercel Deployment

Decide:
- **Keep running**: Easy to reuse or show in future years (minimal cost ~$0)
- **Delete project**: Free up account space (can re-deploy if needed later)

---

## Troubleshooting Deployment Issues

### Vercel Build Fails

```
Error: Build failed with exit code 1
```

Check the build logs:
1. Click **Deployments** tab in Vercel
2. Click failed deployment
3. Scroll to find error message
4. Common issues:
   - Missing `.env.local` variables → Add to Vercel Environment Variables
   - TypeScript errors → Run `npm run type-check` locally, fix and push

### "Supabase connection timeout"

Users getting 504 errors:

1. Check Supabase project is running: Supabase Dashboard → **Settings** → **Status**
2. Verify you have connections available (free tier = 4 concurrent)
3. Restart Supabase project if stuck

### "403 Forbidden" on all pages

RLS policies blocking access:

1. Check user exists in `auth.users` table (Supabase → Authentication → Users)
2. Verify guest exists in `public.guests` for logged-in user
3. Run this SQL in Supabase to check policies:
   ```sql
   SELECT * FROM public.guests WHERE user_id = '<user_uuid>';
   ```

### Rate Limiting / Slow Responses

If `/admin/dashboard` is slow:

1. Check how many guests/invitations exist
2. Run this SQL to add missing indexes:
   ```sql
   CREATE INDEX CONCURRENTLY idx_guests_user_created 
     ON public.guests(user_id, created_at DESC);
   ```
3. Check Supabase query performance: **Logs** → **Slow Queries**

---

## Vercel Environment Variables Reference

| Variable | Format | Example |
|----------|--------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL | `https://abc123xyz.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Long alphanumeric string | `eyJhbGciOiJIUzI1NiIsInR5...` |

**Never expose your Supabase Service Role Key** (different from Anon Key).

---

## Supabase Production Best Practices

### Backup Your Database

1. Enable automatic backups (available on paid plans)
   - Or manually export: **Database** → **Backups**
2. Download weekly copies before event
3. Store in secure location

### Monitor Database Size

Free tier limit: 500 MB per database
- Current project uses ~1-2 MB
- Will scale to ~5-10 MB if fully utilized

### Connection Pool Settings

Free tier: 4 concurrent connections
- For real-time updates: Reduce connection timeout in client
- See `lib/supabase.ts` for settings

---

## Next Year (2027) Setup

To reuse this system for next year:

1. **Option A: New Supabase Project**
   - Create new Supabase project
   - Run migration SQL again
   - Update Vercel env vars to point to new project
   - Deploy

2. **Option B: Clear Existing Data**
   - Keep same Supabase project
   - Delete guest/seat data:
     ```sql
     DELETE FROM public.guests;
     DELETE FROM public.seats;
     DELETE FROM public.invitations;
     -- Recreate seats:
     INSERT INTO public.seats (table_id, seat_number) SELECT t.id, s.seat_number FROM public.tables t CROSS JOIN (SELECT GENERATE_SERIES(1, 10) AS seat_number) s ON CONFLICT DO NOTHING;
     ```
   - Upload new guest CSV

---

## Support & Questions

- **Vercel Docs**: https://vercel.com/docs
- **Supabase Docs**: https://supabase.com/docs
- **Next.js Docs**: https://nextjs.org/docs
- See `CLAUDE.md` for architecture & design questions
