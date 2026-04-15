# Event Day Master Checklist

Complete checklist for setting up and running the Summer Ball Seating System for May 8, 2026 event (and future years).

---

## 📋 Pre-Event (1 Month Before)

### Project & Code Setup
- [ ] Clone repository: `git clone <repo>`
- [ ] Install dependencies: `npm install`
- [ ] Verify TypeScript compiles: `npm run type-check`
- [ ] Verify build works: `npm run build`

### Supabase Production Project
- [ ] Create new Supabase project
- [ ] Copy Project URL and Anon Key
- [ ] Save keys in secure location (1Password, etc.)
- [ ] Update `.env.local` with production keys (local testing)

### Database Setup
- [ ] In Supabase SQL Editor, paste entire `supabase/migrations/001_initial_schema.sql`
- [ ] Click Run → verify all tables created
  - [ ] `invitations` table exists
  - [ ] `guests` table exists
  - [ ] `seats` table exists (350 rows)
  - [ ] `tables` table exists (35 rows)
- [ ] Verify RLS policies enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`)

### Admin User Setup
- [ ] In Supabase: Authentication → Users → Add user
- [ ] Create admin user with your email
- [ ] Edit user → Raw User Meta Data → set `{ "is_admin": true }`
- [ ] Test login locally: `npm run dev` → login with admin email + any order ID

### Vercel Deployment
- [ ] Push code to GitHub main branch
- [ ] Log in to Vercel → Create Project
- [ ] Connect GitHub repo
- [ ] Set environment variables:
  - [ ] `NEXT_PUBLIC_SUPABASE_URL`
  - [ ] `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- [ ] Deploy → verify "Deployment Complete"
- [ ] Visit Vercel URL → verify redirects to `/login`

---

## 📊 2 Weeks Before Event

### Import Guest List
- [ ] Obtain ticketing CSV from organizers (format: `order_id`, `email`, `student_name`, etc.)
- [ ] Format CSV correctly:
  ```
  order_id,email,student_name,student_id,quantity,purchase_date
  uuid-1,guest1@example.com,Guest One,STU001,1,2025-01-15
  uuid-2,guest2@example.com,Guest Two,STU002,1,2025-01-15
  ```
- [ ] Go to production: `/admin/invitations`
- [ ] Upload CSV → verify all rows imported
- [ ] Check: "X invitations imported, Y skipped"
- [ ] Verify in Supabase: count rows in `invitations` table

### Test Full Flow
- [ ] Test guest login:
  - [ ] Go to `/login`
  - [ ] Enter email from CSV + corresponding order_id
  - [ ] Should redirect to `/seating`
- [ ] Test guest seating:
  - [ ] Select a table
  - [ ] Click available seat
  - [ ] Fill form: dietary, alcohol preference, place card name
  - [ ] Click submit
  - [ ] See confirmation: "Table X, Seat Y"
- [ ] Test admin dashboard:
  - [ ] Log in as admin
  - [ ] Go to `/admin/dashboard`
  - [ ] See real-time occupancy grid
  - [ ] Verify all 35 tables shown

### Stress Test (Concurrency)
- [ ] Have 5-10 people log in simultaneously
- [ ] All try selecting same empty table
- [ ] Verify no double-bookings:
  - [ ] Check Supabase: `SELECT COUNT(*) FROM public.seats WHERE guest_id IS NOT NULL;`
  - [ ] Count in database should match count on UI
- [ ] Have 5-10 people try to select same seat
- [ ] Verify only 1 guest gets the seat (others get "already taken" error)

---

## ✅ 1 Week Before Event

### Final Code Review
- [ ] Run `npm run type-check` → 0 errors
- [ ] Run `npm run build` → production build succeeds
- [ ] No console warnings in browser DevTools

### Verify Production Deployment
- [ ] Go to production URL (Vercel)
- [ ] Test login with real guest email
- [ ] Test seat selection
- [ ] Test admin dashboard

### Create Backups
- [ ] Export Supabase data (download SQL backup if available)
- [ ] Save to Google Drive / 1Password
- [ ] Document backup location

### Train Admin Team
- [ ] Schedule 30-min training with admin users:
  - [ ] How to view occupancy in admin dashboard
  - [ ] How to export guest data
  - [ ] How to lock guests if needed
  - [ ] How to handle emergency (see [TROUBLESHOOTING.md](TROUBLESHOOTING.md))
- [ ] Share these docs with admins:
  - [ ] README.md (overview)
  - [ ] TROUBLESHOOTING.md (fix issues)
  - [ ] DATABASE_UTILITIES.md (SQL queries)

### Setup Monitoring
- [ ] Enable Vercel Alerts (if available)
  - [ ] Alert if response time > 2 seconds
  - [ ] Alert if error rate > 5%
- [ ] Have Supabase dashboards ready to monitor

---

## 🚀 Event Day (May 8)

### Morning Of (2 Hours Before 6pm Event)

**7:00 AM**:
- [ ] Wake up, have coffee ☕
- [ ] Open laptop, open all dashboards

**8:00 AM**:
- [ ] **Verify Production URL is Accessible**
  - [ ] Go to vercel-url.com
  - [ ] Should load login page
  - [ ] Check: no error messages

- [ ] **Test Login with Real Guest Email**
  - [ ] Use one email from CSV
  - [ ] Use matching order_id from CSV
  - [ ] Should redirect to `/seating` successfully

- [ ] **Check Admin Dashboard**
  - [ ] Log in as admin
  - [ ] Go to `/admin/dashboard`
  - [ ] See all 35 tables with 0/10 occupancy
  - [ ] No errors in console

- [ ] **Verify Database Connectivity**
  - [ ] Supabase → Dashboard → Status
  - [ ] All services should be green
  - [ ] Check: no errors, normal operations

**9:00 AM**:
- [ ] **Final System Check**
  - [ ] Vercel: all deployments successful (green checkmarks)
  - [ ] Supabase: all services online
  - [ ] DNS: if using custom domain, verify it resolves
  - [ ] Test URL on phone (mobile responsiveness)

**9:30 AM**:
- [ ] **Have Backup Plan Ready**
  - [ ] Have admin's phone number on speed dial
  - [ ] Have laptop with hotspot ready (4G backup)
  - [ ] Have [TROUBLESHOOTING.md](TROUBLESHOOTING.md) open on second monitor
  - [ ] Have [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) ready with SQL queries

**10:00 AM**:
- [ ] All clear! Systems ready for event.

### During Event (6:00 PM - 8:00 PM)

**6:00 PM - Event Starts**:
- [ ] Guests begin arriving, receive login instructions
- [ ] Guests navigate to login page, enter email + order ID
- [ ] Guests select seats online

**6:00 - 8:00 PM** (Monitor Every 15 Minutes):
- [ ] Check Vercel dashboard for errors
- [ ] Check Supabase for database errors
- [ ] Look at occupancy: how many seats filled? (target: 350)
- [ ] Any guest complaints? Keep phone available
- [ ] Monitor response times (should be < 2 sec)

**Admin Actions During Event**:
- [ ] Do NOT lock guests early (let them keep changing seats)
- [ ] Do NOT export data yet (wait until after seating)
- [ ] If critical issue:
  - [ ] See [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
  - [ ] Verify database is responsive
  - [ ] Check Vercel logs for errors
  - [ ] May need to restart Supabase if connection pool exhausted

**8:00 PM - Event Ends**:
- [ ] Seating selections close
- [ ] Admin goes to `/admin/dashboard`
- [ ] Admin clicks **"Lock In"** button → locks all guests
- [ ] Guests can no longer change seats

---

## 📊 Post-Event (After Seating Closes)

### Immediate (Right After 8 PM)

- [ ] **Export Guest Data**
  - [ ] Go to `/admin/export`
  - [ ] Download CSV
  - [ ] Save to Google Drive / email yourself
  - [ ] Filename: `summer-ball-guests-2026-05-08.csv`

- [ ] **Verify All Guests Seated**
  - [ ] Supabase → SQL Editor:
    ```sql
    SELECT COUNT(*) as total_guests FROM public.guests;
    SELECT COUNT(*) as seated FROM public.guests WHERE seat_id IS NOT NULL;
    ```
  - [ ] Note both numbers for records

- [ ] **Thank Guests**
  - [ ] Send email: "Thank you for attending! Your seating info:"
  - [ ] Include: table number, seat number, dietary info

### Within 24 Hours

- [ ] **Debrief with Admin Team**
  - [ ] What went well?
  - [ ] Any issues encountered?
  - [ ] What to improve for next year?

- [ ] **Catering/Logistics**
  - [ ] Use exported CSV for:
    - [ ] Place cards
    - [ ] Dietary requirements
    - [ ] Alcohol preferences
  - [ ] Group by table for catering setup

- [ ] **Archive Data**
  - [ ] Keep backup of Supabase database
  - [ ] Keep CSV export
  - [ ] Store in secure location for records

---

## 🔄 For 2027 Event (Next Year)

### Option A: New Supabase Project (Recommended)

1. Create new Supabase project
2. Run migration SQL on new database
3. Create admin user
4. Update Vercel environment variables to point to new project
5. Deploy new version
6. Import new guest CSV

### Option B: Clear & Reuse Database

1. Delete all guest data from existing database:
   ```sql
   DELETE FROM public.guests;
   DELETE FROM public.invitations;
   DELETE FROM public.seats;
   
   -- Recreate empty seats:
   INSERT INTO public.seats (table_id, seat_number)
   SELECT t.id, s.seat_number 
   FROM public.tables t 
   CROSS JOIN (SELECT GENERATE_SERIES(1, 10) AS seat_number) s
   ON CONFLICT DO NOTHING;
   ```
2. Import new 2027 guest CSV
3. Update Vercel with new event date (if shown in UI)

---

## 📞 Emergency Contacts & Resources

### If Something Goes Wrong

**Immediate Steps**:
1. Check [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for your issue
2. Use [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) SQL queries to diagnose
3. Check Vercel logs and Supabase logs
4. Restart affected service (last resort)

**Contact Info**:
- **Vercel Support**: vercel.com/support (email, chat)
- **Supabase Support**: supabase.com/support (Discord, email)
- **React/Next.js**: nextjs.org/docs

### Documentation

- **Quick Start**: [README.md](README.md)
- **Setup Instructions**: [SETUP.md](SETUP.md)
- **Deployment Details**: [DEPLOYMENT.md](DEPLOYMENT.md)
- **Code Structure**: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md)
- **SQL Utilities**: [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md)
- **Troubleshooting**: [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- **Architecture**: [CLAUDE.md](CLAUDE.md)

---

## 📈 Success Metrics

### Check After Event

- [ ] All 350 guests able to log in (or as many as sent invites)
- [ ] No double-bookings (each seat occupied by ≤ 1 guest)
- [ ] No 503 errors, minimal 404s
- [ ] Average response time < 2 seconds
- [ ] Guests rated experience positively
- [ ] Admin was able to manage system easily
- [ ] Export CSV worked and catering could use it

### Improvement Ideas for Future

Based on event results:
- [ ] Add QR code check-in at door?
- [ ] Email guests their seat assignment?
- [ ] Show seating chart visualization?
- [ ] Add dietary requirements export format optimization?
- [ ] Implement real-time notifications?

---

## 📝 Notes

**For Event Organizers**:
- Notify guests of login URL 24 hours before event
- Remind guests to log in by [cutoff time]
- Have QR code with login URL at entrance

**For Tech Team**:
- Have email list of all admin users
- Have Supabase/Vercel login credentials backed up
- Have production database password in secure location
- Have phone numbers for critical team members

**For Future Years**:
- Update event date in emails/UI
- Verify guest CSV format matches expected columns
- Test with real network (not just local)
- Have 30+ concurrent user load test pass before event

---

## ✨ Good Luck!

If you've followed this checklist, the system should run smoothly. Remember:
- Monitor dashboards throughout event
- Have [TROUBLESHOOTING.md](TROUBLESHOOTING.md) bookmarked
- Don't panic—most issues have simple fixes
- Guests are forgiving if system temporarily has issues

**You've got this!** 🎉

For questions, refer to [README.md](README.md) overview or reach out to development team.
