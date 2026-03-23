# Summer Ball Seating System

A secure, concurrent-safe seating assignment system for 350 guests at a summer ball.

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Set up Supabase Database

1. Go to your Supabase project dashboard
2. SQL Editor → New Query
3. Copy-paste entire contents of `supabase/migrations/001_initial_schema.sql`
4. Click **Run** to execute

### 3. Create Admin User

1. In Supabase: **Authentication** → **Users**
2. Create or select a user
3. Click the user, expand **Raw User Meta Data**
4. Add: `{ "is_admin": true }`
5. Save

### 4. Run Development Server

```bash
npm run dev
```

Visit http://localhost:3000

## Features

✅ **Authentication**: Magic links (email-based)  
✅ **Guest Dashboard**: Browse tables, select seats, manage dietary preferences  
✅ **Admin Dashboard**: Bulk invite guests, view all data, export CSV  
✅ **Concurrent Safe**: PostgreSQL transactions prevent double-booking  
✅ **Secure**: Row-level security (RLS) policies  
✅ **Free Hosting**: Vercel + Supabase free tier  

## Project Structure

```
├── app/                    # Next.js pages
│   ├── (auth)/             # Login & callback
│   ├── (guest)/            # Seating & dashboard
│   ├── (admin)/            # Admin pages
│   ├── api/                # API routes
│   └── globals.css
├── lib/                    # Utilities
│   ├── supabase.ts
│   ├── auth.ts
│   └── types.ts
├── supabase/migrations/    # SQL schema
├── .env.local              # Supabase keys
└── CLAUDE.md               # Design doc
```

See `CLAUDE.md` for detailed architecture and design decisions.