# Troubleshooting Guide

Common issues, their causes, and solutions for the Summer Ball Seating System.

---

## 🚨 Critical Issues (Event Day)

### Website is Down / Cannot Access URL

**Symptoms**: `Error 503` or page won't load

**Possible Causes**:
- Vercel deployment failed
- Database connection issue
- DNS propagation delayed

**Solutions**:

1. **Check Vercel Status**
   - Go to vercel.com → Dashboard → Project
   - Look at Deployments tab—should show green checkmark on latest
   - If red X: deployment failed, check logs
   - Fix: Redeploy by pushing new commit or clicking "Redeploy" button

2. **Check Supabase Status**
   - Go to supabase.com → Dashboard → Project → Settings → Status
   - Should show all services online (green)
   - If red: project may be paused or rate-limited
   - Fix: Check billing, restart project, increase connection limit

3. **Check DNS / Domain**
   - If using custom domain, verify CNAME record is correct
   - Visit Vercel project → Settings → Domains → check status
   - Wait up to 60 minutes for DNS propagation if recently changed
   - Test with base Vercel URL (e.g., `project.vercel.app`) if custom domain fails

4. **Temporary Fix**: Use Vercel's default URL
   - Visit `<project>.vercel.app` directly (without custom domain)

---

### Login Page Loads But Login Fails (Always 401)

**Symptoms**: Enter any email + order ID, get error: "Invalid credentials"

**Possible Causes**:
- Supabase URL or key is wrong in `.env` / Vercel settings
- Database schema not initialized (migration not run)
- Invitations table is empty

**Solutions**:

1. **Verify Environment Variables in Vercel**
   - Go to Vercel → Project Settings → Environment Variables
   - Check that `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set
   - Values should match production Supabase project (Settings → API)
   - If wrong: update values and redeploy

2. **Check Database Initialization**
   - Go to Supabase → SQL Editor → new query
   - Run: `SELECT COUNT(*) FROM public.invitations;`
   - Should return > 0
   - If 0: import CSV file via admin page or manually insert test invitations

3. **Test with Known Credentials**
   - In Supabase, check Tables → invitations
   - Should see at least one row with email + order_id
   - Copy an email and order_id
   - Try logging in with those exact values (case-sensitive)

4. **Check Logs**
   - Vercel: Project → Deployments → click latest → Functions logs
   - Look for errors in `/api/auth/login` logs
   - Supabase: Dashboard → Logs → Auth (check for auth errors)

---

### Guests Can't Select Seats (500 Error)

**Symptoms**: Clicking seat shows error or hangs indefinitely

**Possible Causes**:
- Database error (RLS policy issue, missing index)
- Supabase connection pool exhausted
- Race condition leading to data corruption

**Solutions**:

1. **Check Supabase Logs**
   - Go to Supabase → Logs
   - Look for errors related to `seats`, `guests` tables
   - Common: "relation 'public.seats' does not exist" = database not initialized

2. **Verify Indexes Exist**
   - Supabase → SQL Editor → new query
   - Run: `SELECT * FROM pg_indexes WHERE tablename = 'seats';`
   - Should show multiple indexes
   - If missing: run migration SQL again

3. **Check Connection Pool**
   - Supabase → Logs → look for "connection pool exhausted"
   - Free tier = 4 concurrent connections
   - If near limit: guests may need to retry
   - Permanent fix: upgrade to paid plan (if budget allows)

4. **Restart Database (Last Resort)**
   - Supabase → Project Settings → Restart Database
   - ⚠️ This disconnects all users; do only if critical issue
   - All guests will be logged out

---

### Multiple Users Double-Booking Same Seat

**Symptoms**: Two guests claim they have the same seat

**Possible Causes**:
- Race condition not properly handled
- Database constraint violated
- API returning wrong success response

**Solutions**:

1. **Check Database Integrity**
   - Supabase → SQL Editor
   - Run: `SELECT guest_id, COUNT(*) FROM public.seats GROUP BY guest_id HAVING COUNT(*) > 1;`
   - If results found: multiple guests in same seat (data corruption)

2. **Find & Fix Duplicate Assignments**
   - Run: `SELECT * FROM public.seats WHERE guest_id = '<guest_uuid>';`
   - Should return only one seat (or NULL if unassigned)
   - If multiple: delete extra assignments:
     ```sql
     DELETE FROM public.seats 
     WHERE id IN (
       SELECT id FROM public.seats 
       WHERE guest_id = '<guest_uuid>' 
       ORDER BY assigned_at DESC OFFSET 1
     );
     ```

3. **Reassign Conflicted Guests**
   - Ask affected guests to log back in
   - They should click "change seat"
   - Select a different available seat
   - System will prevent double-booking going forward

---

## ⚠️ High-Priority Issues

### Admin Dashboard Not Loading

**Symptoms**: Blank page or "Loading..." spins forever

**Possible Causes**:
- User not actually admin (missing `is_admin: true` in metadata)
- Large dataset causing slow query
- Session timeout

**Solutions**:

1. **Verify Admin Privileges**
   - Go to Supabase → Authentication → Users
   - Click on the user
   - Scroll to Raw User Meta Data
   - Should see `{ "is_admin": true }`
   - If missing: edit to add it

2. **Check Query Performance**
   - Supabase → Logs → search for slow queries
   - If dashboard queries take > 5 seconds: add indexes
   - See [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) for index commands

3. **Try Hard Refresh**
   - Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
   - Clear browser cache and reload

4. **Check Browser Console**
   - Open DevTools (F12 → Console tab)
   - Look for error messages
   - Screenshot & share with development team

---

### Import CSV Fails / No Data Uploaded

**Symptoms**: Click "Upload", get error or nothing happens

**Possible Causes**:
- CSV format incorrect
- File too large
- Duplicate emails/order IDs
- API endpoint error

**Solutions**:

1. **Verify CSV Format**
   - Required columns: `order_id`, `email`, `student_name`, `student_id`, `quantity`, `purchase_date`
   - Example:
     ```
     order_id,email,student_name,student_id,quantity,purchase_date
     uuid-123,john@example.com,John Smith,STU001,1,2025-01-15
     ```
   - Save as UTF-8 CSV (not Excel format)
   - Check first row is header, not data

2. **Check File Size**
   - CSV should be < 10 MB
   - If > 10 MB: split into multiple files and upload separately

3. **Look for Duplicate Check**
   - System skips emails already in `invitations` table
   - To force reimport: delete old records in Supabase admin first

4. **Enable Logging**
   - Browser DevTools → Console → look for error messages
   - Check Vercel Logs → Functions → `/api/admin/upload-invitations`
   - Look for "error" or "rejected" messages

5. **Manual Import (Fallback)**
   - If upload still fails, manually add via:
   - Supabase → Tables → invitations → Insert row
   - Or use SQL: `INSERT INTO public.invitations (...) VALUES (...);`

---

### Export CSV is Empty or Missing Data

**Symptoms**: Download CSV but data is incomplete

**Possible Causes**:
- No guests logged in yet
- Export only shows data for admin's query
- Data encoding issue

**Solutions**:

1. **Check Data Exists**
   - Verify guests have logged in (should exist in `public.guests`)
   - Supabase → Tables → guests → should see rows

2. **Check Query in Database**
   - Supabase → SQL Editor:
     ```sql
     SELECT COUNT(*) FROM public.guests;
     SELECT COUNT(*) FROM public.seats WHERE guest_id IS NOT NULL;
     ```
   - If counts are 0: no one has logged in yet, so nothing to export

3. **Try Manual Export**
   - Supabase → Tables → guests → click "Export"
   - But this doesn't include seat/table info
   - Better: use SQL query from [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md)

4. **Check File Encoding**
   - Excel sometimes has encoding issues with special characters
   - Open in text editor to verify content
   - If corrupted: re-export and open in Google Sheets instead

---

### Guests Locked Out After Date/Time

**Symptoms**: Guests trying to select seat get error: "Seating is locked"

**Possible Causes**:
- Cutoff timestamp has passed (if admin set auto-lock date)
- Admin manually clicked "Lock In" button
- System date/time misconfigured

**Solutions**:

1. **Check Lock Status**
   - Supabase → SQL Editor:
     ```sql
     SELECT COUNT(*) as locked FROM public.guests WHERE is_locked = TRUE;
     ```
   - If > 0: guests are locked

2. **Unlock Guests (if premature)**
   - Supabase → SQL Editor:
     ```sql
     UPDATE public.guests SET is_locked = FALSE WHERE is_locked = TRUE;
     ```
   - Guests can now change seats again

3. **Check System Clock**
   - Vercel server time vs cutoff time
   - If Vercel clock is wrong: contact Vercel support
   - Supabase server time is in UTC

4. **Check Admin Dashboard**
   - `/admin/dashboard` should show current lock status
   - If locked: admin can click "Unlock" button to reverse

---

## 📊 Data & Integrity Issues

### "Guest Not Found" Error

**Symptoms**: Logged in but clicking "Edit Profile" shows error

**Possible Causes**:
- Guest record wasn't created at login
- Guest record was deleted or orphaned
- Session is invalid

**Solutions**:

1. **Verify Guest Record Exists**
   - Supabase → SQL Editor:
     ```sql
     SELECT * FROM public.guests WHERE user_id = '<session_user_id>';
     ```
   - If no results: guest record doesn't exist

2. **Create Guest Record Manually**
   - Go to login page and log in again
   - System should auto-create guest record on first login
   - Try refreshing `/seating` page

3. **Check Session Validity**
   - Open Browser DevTools → Application → Cookies
   - Look for `sb-auth-token` or similar
   - If missing: user is not actually authenticated, need to log in again

4. **Manual Guest Creation (Last Resort)**
   - Supabase → Tables → guests → Add row manually
   - Set: `user_id` (from `auth.users`), `name`, `place_card_name`, etc.
   - Guest should then be able to access profile

---

### Seats Showing as Occupied But Guest Can't Log In

**Symptoms**: Admin sees seat assigned to ghost guest

**Possible Causes**:
- Guest logged in but didn't complete profile
- User account was deleted but seat still references them
- Orphaned foreign key

**Solutions**:

1. **Find the Orphaned Reference**
   - Supabase → SQL Editor:
     ```sql
     SELECT s.id, s.table_id, s.seat_number, s.guest_id
     FROM public.seats s
     LEFT JOIN public.guests g ON s.guest_id = g.id
     WHERE s.guest_id IS NOT NULL AND g.id IS NULL;
     ```

2. **Clean Up**
   - Delete the orphaned reference:
     ```sql
     UPDATE public.seats SET guest_id = NULL WHERE guest_id = '<orphaned_id>';
     ```

3. **Verify Seats Are Now Available**
   - Supabase → SQL Editor:
     ```sql
     SELECT COUNT(*) FROM public.seats WHERE guest_id IS NULL;
     ```
   - Should be back to 350 (if no one assigned) or higher

---

## 🔍 Performance Issues

### Website is Slow / Sluggish

**Symptoms**: Pages load slowly, buttons take time to respond

**Possible Causes**:
- Network latency
- API query taking too long
- Client-side JavaScript heavy
- Database query not optimized

**Solutions**:

1. **Check Network Tab (Browser DevTools)**
   - F12 → Network tab
   - Reload page
   - Look for slow requests (red/yellow)
   - If API call is slow (> 2 sec): database issue

2. **Optimize Database Query**
   - Supabase → Logs → slow queries
   - Look for queries taking > 1 second
   - Add missing index:
     - See [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) for index commands

3. **Check Supabase Connection Pool**
   - If many concurrent users: pool may be full
   - Free tier = 4 connections
   - Solution: upgrade to paid tier or reduce concurrent users

4. **Client-Side Cache**
   - Tables list is often fetched; should be cached
   - Check if `/api/tables/list` is being called multiple times
   - Add caching in API handler if needed

5. **Monitor Metrics**
   - Vercel Analytics → check response times
   - Supabase Dashboard → Database → check CPU/connections

---

### Seat Selection Hangs (Infinite Loading)

**Symptoms**: Click "Assign Seat" and spinner never stops

**Possible Causes**:
- API endpoint not responding
- Database locked
- Network disconnection

**Solutions**:

1. **Force Timeout**
   - Wait 30 seconds, then refresh page
   - Try selecting a different seat
   - If still hangs: check connection/server status

2. **Check API Logs**
   - Vercel → Project → Deployments → Functions logs
   - Search for `/api/seats/select`
   - Should see successful response or error code
   - If no logs: request may not have been sent

3. **Check Database Lock**
   - Supabase → SQL Editor:
     ```sql
     SELECT * FROM pg_stat_activity WHERE state = 'active';
     ```
   - If many active sessions: try restarting database

4. **Clear Browser Cache**
   - DevTools → Application → Clear storage → Clear all
   - Refresh page
   - Try again

---

## 🔐 Security & Auth Issues

### User Claims They're Locked Out

**Symptoms**: Gets 403 Forbidden or "Access Denied" error

**Possible Causes**:
- RLS policy is too restrictive
- Session expired
- Account was disabled or deleted

**Solutions**:

1. **Try Logging In Again**
   - Log out: `/logout`
   - Log back in with email + order ID
   - Session should refresh

2. **Verify User Exists in Database**
   - Supabase → Authentication → Users
   - Search for their email
   - Should be in the list
   - If not: they haven't logged in yet, can't access system

3. **Check RLS Policies**
   - Supabase → SQL Editor → run:
     ```sql
     SELECT * FROM pg_policies WHERE tablename = 'guests';
     ```
   - Should see policy allowing SELECT where `user_id = auth.uid()`
   - If policy is broken: fix and redeploy

4. **Reset User Session**
   - Supabase → Authentication → Users → click user → Sign Out
   - User must log in again
   - New session should work

---

### Admin Can't Access `/admin` Pages

**Symptoms**: `/admin/dashboard` redirects to `/login` or shows 403

**Possible Causes**:
- Missing `is_admin: true` flag in metadata
- Session not recognized as admin
- Not logged in

**Solutions**:

1. **Verify is_admin Flag**
   - Supabase → Authentication → Users → click user
   - Scroll to Raw User Meta Data
   - Must contain: `{ "is_admin": true }`
   - If missing: click edit, add it, click update user

2. **Log Out & Back In**
   - Old session may not have admin flag
   - Go to `/logout`
   - Log back in
   - Session should now have is_admin flag

3. **Check Browser Console**
   - F12 → Console
   - Look for auth-related errors
   - May show why redirect occurred

---

## 🔧 Supabase-Specific Issues

### "Connection Refused" or "Network Error"

**Symptoms**: Cannot connect to Supabase at all

**Possible Causes**:
- Supabase project is paused
- Database out of storage
- Network firewall issue

**Solutions**:

1. **Check Supabase Status**
   - supabase.com → Dashboard
   - Go to your project → Settings → Status
   - All services should show green
   - If red: project may be paused or bill issue

2. **Check Project Billing**
   - supabase.com → Settings → Billing
   - Verify account is in good standing
   - If storage limit reached: delete data or upgrade

3. **Restart Project**
   - Settings → General → pause/unpause project
   - Wait 2 minutes
   - Try again

4. **Check Firewall / Security**
   - Supabase free tier allows all IPs
   - Paid plans may have IP restrictions
   - Verify Vercel IP is not blocked (unlikely on free tier)

---

### Migrations Not Running / Tables Missing

**Symptoms**: Error "relation 'public.seats' does not exist", 404 on tables

**Possible Causes**:
- Migration SQL not executed
- Wrong Supabase project
- Schema was dropped

**Solutions**:

1. **Verify Tables Exist**
   - Supabase → Tables (left sidebar)
   - Should show: `invitations`, `tables`, `seats`, `guests`
   - If missing: run migration

2. **Re-run Migration**
   - Supabase → SQL Editor → New Query
   - Open file: `supabase/migrations/001_initial_schema.sql`
   - Copy entire contents
   - Paste into SQL editor
   - Click Run
   - Wait for completion

3. **Verify Correct Supabase Project**
   - Check you're in the right project (URL should match `.env`)
   - Easy mistake: editing development project schema instead of production

4. **Check for Error Messages**
   - SQL Editor may show specific error
   - Common: duplicate table name (if migration ran twice)
   - Solution: delete old tables first or use `IF NOT EXISTS` clauses

---

### RLS Policies Not Working

**Symptoms**: Users can see other users' data (major security issue!)

**Possible Causes**:
- RLS not enabled on tables
- Policies have incorrect logic
- Auth session not being passed correctly

**Solutions** (⚠️ Priority 1 - Security):

1. **Check RLS is Enabled**
   - Supabase → SQL Editor:
     ```sql
     SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
     ```
   - All `rowsecurity` should be `true`
   - If `false`: enable with:
     ```sql
     ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
     ALTER TABLE public.seats ENABLE ROW LEVEL SECURITY;
     ```

2. **Review Policy Logic**
   - Supabase → SQL Editor:
     ```sql
     SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = 'guests';
     ```
   - Verify policies look correct
   - For guests: should allow SELECT where user_id matches

3. **Test Policy Manually**
   - Log in as guest A
   - Try to query guest B's data via API
   - Should get 0 rows (RLS filtering)
   - If you see guest B's data: RLS is broken

4. **Re-run Migration to Fix Policies**
   - If policies are broken, re-run migration SQL
   - Backup any data first (see [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md))

---

## 📞 Still Need Help?

If none of these solutions work:

1. **Gather Information**
   - Screenshot of error message
   - URL & what you clicked
   - User email (if guest-related)
   - Time issue occurred

2. **Check Logs**
   - Vercel Logs: Project → Deployments → Functions
   - Supabase Logs: Dashboard → Logs tab
   - Browser Console: F12 → Console tab

3. **Contact Support**
   - Vercel: vercel.com/support
   - Supabase: supabase.com/support
   - GitHub Issues: file a bug report

4. **Fallback: Manual Workaround**
   - Edit database directly in Supabase UI
   - Reassign seats, create users, etc. manually
   - System will continue working while you debug

---

## Preventive Measures (Reduce Downtime)

### Before Event Day

- [ ] Test full login flow 5 times
- [ ] Verify databases & backups
- [ ] Load test with 30-40 concurrent users
- [ ] Test seat selection under load
- [ ] Verify exports work
- [ ] Have 2+ admins trained & ready
- [ ] Have admin phone number on speed-dial

### During Event

- [ ] Monitor Vercel & Supabase dashboards
- [ ] Have laptop + 4G backup connection
- [ ] Keep database logs accessible
- [ ] Have quick SQL queries ready (from [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md))
- [ ] Communicate any outages to guests immediately

---

See also:
- [README.md](README.md) - Quick start
- [DEPLOYMENT.md](DEPLOYMENT.md) - Setup & deploy
- [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) - SQL queries
- [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) - Code structure
