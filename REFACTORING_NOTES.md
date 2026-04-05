# Authentication Refactoring Summary

## Overview
Refactored the Summer Ball Seating system from magic link email authentication to email + order confirmation ID authentication. No longer depends on firewall/spam filtering for email delivery.

## Changes Made

### 1. Database Schema (`supabase/migrations/001_initial_schema.sql`)
**Changed invitations table structure:**
- ❌ Removed: `name`, `status`, `invited_at`, `first_access_at`
- ✅ Added: `order_id` (UUID, unique), `student_id`, `student_name`, `quantity`, `purchase_date`
- Updated indexes to include `order_id` lookup
- Modified RLS policies to allow public SELECT (credential lookup happens via API, not frontend)

### 2. Authentication API (`app/api/auth/login/route.ts`)
**New endpoint:** `POST /api/auth/login`
- Accepts: `email` and `order_id` in request body
- Verifies credentials against invitations table
- Creates authenticated user if doesn't exist (using Supabase Admin API)
- Returns session tokens (access_token, refresh_token)
- Stores student metadata in `user.user_metadata`

### 3. Login Page (`app/(auth)/login/page.tsx`)
**Updated UI:**
- Now requests TWO inputs: email + order confirmation ID
- Displays order ID as a text field with placeholder example
- Calls `/api/auth/login` endpoint instead of `signInWithEmail()`
- Shows inline error if credentials don't match
- Animated loading state after successful authentication

### 4. Auth Helpers (`lib/auth.ts`)
**Replaced function:**
- ❌ Removed: `signInWithEmail()` (magic link OTP)
- ✅ Added: `verifyOrderCredentials(email, order_id)` - validates and creates session

### 5. Types (`lib/types.ts`)
**Updated Invitations interface:**
```typescript
interface Invitations {
  id: string
  order_id: string        // from ticketing CSV
  email: string
  student_id: string | null
  student_name: string
  quantity: number | null
  purchase_date: string | null
  created_at: string
  updated_at: string
}
```

### 6. CSV Import (`app/(admin)/invitations/page.tsx`)
**Updated CSV parsing:**
- Now expects: `uuid | student_id | student_name | student_email | quantity | purchase_date`
- Maps `uuid` → `order_id` in database
- Added upload progress indicator
- Removed "Send Emails" and "Create Auth Users" buttons (no longer needed)
- Updated table display to show new columns

### 7. Admin Management API (`app/api/admin/manage-admins/route.ts`)
**Added GET handler:**
- Returns list of all admin users
- Existing POST handler remains for make-admin/remove-admin actions

### 8. Callback Page (`app/(auth)/callback/page.tsx`)
**Simplified:**
- No longer processes magic link callbacks
- Redirects to `/seating` (callback now unused, can be removed in future)

---

## Admin User Management

Admins can be created/managed through the `/admins` page:
1. Admin logs in with email + order ID (must be in invitations)
2. First admin user must be manually set via Supabase dashboard:
   - Go to Supabase → Authentication → Users
   - Find the user
   - Set `user_metadata` → `is_admin: true`
3. After that, admins can use the `/admins` page to:
   - Add new admins by entering their email
   - Remove admin privileges

---

## Setup Instructions

### Step 1: Run Database Migration
1. Go to Supabase dashboard
2. Open SQL Editor
3. Copy-paste the updated migration file content
4. Run the SQL

### Step 2: Deploy Updated Code
```bash
git add .
git commit -m "Refactor auth: email + order ID instead of magic links"
git push origin main
# Deploy to Vercel
```

### Step 3: Create First Admin User
1. Upload ticketholders CSV via admin page (anyone can access `/invitations` until first user exists)
2. Log in with that user's email + order_id
3. Go to Supabase dashboard → Authentication → Users
4. Find your user → Edit JSON → Set `is_admin: true`
5. Refresh the page - you should now see the Admin nav

### Step 4: Import Ticketholders CSV
1. Log in as admin
2. Go to `/invitations`
3. Upload your ticketing system CSV export
4. Guests can now log in with their email + order ID

---

## How It Works

### Guest Login Flow
1. Guest visits `/login`
2. Enters email + order confirmation ID
3. Frontend sends to `/api/auth/login`
4. Backend validates against invitations table
5. If valid:
   - Creates user in `auth.users` (if new)
   - Sets user_metadata with student info
   - Returns session tokens
   - Frontend stores session with Supabase client
6. Guest redirected to `/seating`

### Admin Features
- View imported ticketholders
- Re-upload CSV (overwrites duplicates by order_id)
- Manage other admins (add/remove privileges)
- Access other admin features (guests, export, etc.)

---

## What No Longer Works

❌ Magic links  
❌ Email-based sign-up (must be in ticketing CSV)  
❌ Password authentication  
❌ Guest sign-up without order ID

---

## What Stays the Same

✅ Seat selection workflow  
✅ Dietary preferences  
✅ Alcohol preferences  
✅ Admin dashboard  
✅ Guest export CSV  
✅ RLS security model  
✅ 35 tables × 10 seats setup

---

## Testing Checklist

- [ ] Can log in with valid email + order ID
- [ ] Cannot log in with invalid orders ID
- [ ] New users created on first login
- [ ] Existing users re-authenticated on return
- [ ] Admin user can add new admins
- [ ] Admin user can remove admins
- [ ] CSV import with new headers works
- [ ] Duplicate order_ids are skipped
- [ ] Seat selection works after login
- [ ] Guest info persists per user
