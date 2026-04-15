# Documentation Index

Quick guide to which document to read based on your needs.

---

## 🎯 I want to... (Pick your scenario)

### **Just Get Started (First Time)**
Start here → **[README.md](README.md)** (10 min read)
- Overview of what the system does
- Quick 5-minute setup
- Feature highlights

### **Set Up for the Event (Full Instructions)**
Read → **[DEPLOYMENT.md](DEPLOYMENT.md)** (30 min read)
- Complete Supabase setup (copy-paste SQL commands)
- Complete Vercel deployment
- Environment variables explained
- Pre-event testing checklist

### **Run the Event (May 8 & Before)**
Read → **[EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md)** (5 min scan)
- Day-by-day setup checklist (1 month before to event)
- Morning-of verification steps
- During-event monitoring guide
- Post-event data export

### **Something is Broken / Find a Fix**
Go to → **[TROUBLESHOOTING.md](TROUBLESHOOTING.md)** (5-15 min depending on issue)
- Critical issues (event day rescue)
- Common login/auth problems
- Database & performance issues
- Concurrency & seat selection bugs
- Emergency procedures

### **Access or Query the Database**
Go to → **[DATABASE_UTILITIES.md](DATABASE_UTILITIES.md)** (reference)
- SQL queries to view data
- Queries to modify/fix data
- Database statistics
- Maintenance commands

### **Modify Code or Extend Features**
Read → **[DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md)** (30 min read)
- Project structure explained
- Authentication flow walkthrough
- How API endpoints work
- How to add features
- Performance optimizations

---

## 📚 Document Reference

| Document | Purpose | Read Time | For Whom |
|----------|---------|-----------|----------|
| [README.md](README.md) | Overview & quick start | 10 min | Everyone |
| [SETUP.md](SETUP.md) | Local dev setup & implementation guide | 20 min | Developers, Project Owners |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Production deployment guide | 30 min | DevOps, Project Owner |
| [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) | Code structure & extension guide | 30 min | Developers |
| [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) | SQL queries & maintenance | Reference | Admins, DBAs |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Problems & solutions | Reference | Admins, Event Day Managers |
| [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) | Event setup & running | Reference | Event Day Manager |
| [CLAUDE.md](CLAUDE.md) | Architecture & design decisions | 20 min | Architects, Long-term Maintainers |

---

## 📋 Checklist by Role

### 🧑‍💼 Project Owner / Event Organizer

**Before Event (1 Month)**:
1. Read [README.md](README.md) for overview
2. Follow [DEPLOYMENT.md](DEPLOYMENT.md) to deploy system
3. Have team run through [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) pre-event section
4. Keep [TROUBLESHOOTING.md](TROUBLESHOOTING.md) open on event day

**Event Day**:
1. Use [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) morning-of section
2. Monitor Vercel & Supabase dashboards
3. Reference [TROUBLESHOOTING.md](TROUBLESHOOTING.md) if issues arise

**After Event**:
1. Follow post-event checklist to export & backup data
2. Archive documentation for 2027

---

### 👨‍💻 Developer (Writing/Modifying Code)

**First Day**:
1. Read [README.md](README.md) (quick overview)
2. Follow [SETUP.md](SETUP.md) local setup section
3. Skim [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md)

**When Adding Features**:
1. Check [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) for examples
2. Use [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) for SQL
3. Reference [CLAUDE.md](CLAUDE.md) for architecture

**Debugging**:
1. Check [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
2. Use [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) diagnostics

---

### 🔧 DevOps / Infrastructure

**Setup (First Time)**:
1. Read [DEPLOYMENT.md](DEPLOYMENT.md) completely
2. Understand [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) for DB backups
3. Set up monitoring alerts

**Maintenance**:
1. Keep [TROUBLESHOOTING.md](TROUBLESHOOTING.md) handy
2. Use [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) for health checks
3. Reference [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) for code changes

---

### 👮‍♀️ Admin (Event Day Operations)

**Before Event**:
1. Read [README.md](README.md) overview
2. Skim [DEPLOYMENT.md](DEPLOYMENT.md) to understand tech
3. Review [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) admin tasks
4. Bookmark [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) for quick SQL

**Event Day**:
1. Follow [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) step-by-step
2. Have [TROUBLESHOOTING.md](TROUBLESHOOTING.md) + [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) open
3. Use SQL queries to diagnose issues

---

### 🎓 2027 Team (Next Year Event)

**Preparation**:
1. Read [README.md](README.md) for overview
2. Review [DEPLOYMENT.md](DEPLOYMENT.md) "Next Year" section
3. Check [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) to understand previous year's process
4. Review [SETUP.md](SETUP.md) if making code changes

**Before Event**:
1. Follow [DEPLOYMENT.md](DEPLOYMENT.md) to set up new instance
2. Use [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) to prepare

**Event**:
1. Execute [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md)
2. Reference [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for issues

---

## 🚀 Common Paths

### "I need to deploy this for production (First time ever)"
1. Clone repo
2. Read [README.md](README.md) (5 min)
3. Follow [DEPLOYMENT.md](DEPLOYMENT.md) exactly (30 min)
4. Test login & seating (5 min)
5. **Done!**

### "Code isn't working, what's wrong?"
1. Check browser console (F12) for errors
2. Go to [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
3. Find your symptom
4. Follow solution steps
5. If still broken: check [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) for code explanation

### "I want to add a new feature (e.g., dietary requirements export)"
1. Read "Common Development Tasks" in [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md)
2. Review relevant API endpoint in that guide
3. Update database schema in Supabase
4. Update API route
5. Update frontend component
6. Test locally, then push

### "Event day is in 1 week, what do I do?"
1. ✅ Check [SETUP.md](SETUP.md) if not already deployed
2. ✅ Finish [DEPLOYMENT.md](DEPLOYMENT.md) if not deployed
3. ✅ Pre-event testing from [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md)
4. ✅ Train admin team
5. ✅ Run stress test
6. ✅ You're ready!

---

## 📖 Reading Order by Scenario

### Scenario 1: "Starting From Scratch"

Timeline: 2-3 hours total

1. Read [README.md](README.md) — 10 min
2. Skim [CLAUDE.md](CLAUDE.md) — 10 min (understand architecture)
3. Follow [DEPLOYMENT.md](DEPLOYMENT.md) step-by-step — 45 min
4. Read [SETUP.md](SETUP.md) local dev section — 10 min
5. Test system locally & on Vercel — 30 min

### Scenario 2: "Taking Over Existing System"

Timeline: 4-6 hours total

1. Read [README.md](README.md) — 10 min
2. Read [CLAUDE.md](CLAUDE.md) (full understanding) — 20 min
3. Read [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) (understand code) — 30 min
4. Review [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) — 10 min
5. Explore codebase & Supabase data — 90 min
6. Test local changes, understand API flow — 60 min

### Scenario 3: "Event Day Crisis (3 days before)"

Timeline: Depends on issue

1. Scan [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) to understand current state
2. Check [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for common issues
3. Run diagnostics from [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md)
4. Check Vercel logs
5. Follow solution steps
6. Test fix

---

## 🎯 Quick Links to Common Tasks

### Database Operations
- View all guests: [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md#see-all-guests-who-logged-in)
- Find unassigned guests: [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md#find-unassigned-guests-no-seat)
- Make a user admin: [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md#make-a-user-admin)
- Export guest data: [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md#export-all-guest-data-for-cateringplace-cards)

### Event Day Operations
- Pre-event checklist: [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md#-1-week-before-event)
- Morning-of setup: [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md#event-day-may-8)
- During event monitoring: [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md#during-event-600-pm---800-pm)
- Post-event tasks: [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md#-post-event-after-seating-closes)

### Troubleshooting
- Website is down: [TROUBLESHOOTING.md](TROUBLESHOOTING.md#website-is-down--cannot-access-url)
- Login fails: [TROUBLESHOOTING.md](TROUBLESHOOTING.md#login-page-loads-but-login-fails-always-401)
- Seat selection broken: [TROUBLESHOOTING.md](TROUBLESHOOTING.md#guests-cant-select-seats-500-error)
- Double-booking: [TROUBLESHOOTING.md](TROUBLESHOOTING.md#multiple-users-double-booking-same-seat)
- Database issues: [TROUBLESHOOTING.md](TROUBLESHOOTING.md#supabase-specific-issues)

### Development
- Project structure: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md#project-structure--file-organization)
- Auth flow: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md#authentication-flow-custom-credentials)
- Add new feature: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md#common-development-tasks)
- API reference: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md#api-endpoints---how-they-work)

---

## 📞 Document Not Found?

If you can't find what you're looking for:

1. **Search this index** — Use browser Find (Ctrl+F / Cmd+F)
2. **Check section headers** — Docs are organized by task
3. **Read [README.md](README.md)** — If confused about overall system
4. **Contact development team** — If truly stuck

---

## 🗺️ Map of All Documents

```
Summer-Ball-Seating/
├── README.md ..................... START HERE
├── DEPLOYMENT.md ................. How to deploy
├── SETUP.md ....................... How to set up locally
├── EVENT_DAY_CHECKLIST.md ........ How to run event
├── DEVELOPER_GUIDE.md ............ Code structure & development
├── DATABASE_UTILITIES.md ......... SQL queries & admin tasks
├── TROUBLESHOOTING.md ............ Fixes for common issues
├── CLAUDE.md ..................... Architecture & design
└── DOCS_INDEX.md (this file) .... Navigation guide
```

---

## ✨ Pro Tips

**Bookmark these**:
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — for event day emergencies
- [DATABASE_UTILITIES.md](DATABASE_UTILITIES.md) — for quick SQL lookup
- [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) — for day-of operations

**Print these**:
- [EVENT_DAY_CHECKLIST.md](EVENT_DAY_CHECKLIST.md) — your playbook
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) critical issues section

**Keep handy**:
- Supabase project URL & keys
- Vercel deployment URL
- Admin user email
- Team contact info

---

## 🎉 You're Ready!

Pick your scenario above and follow the recommended reading path. If you encounter issues, jump to [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

**Good luck!**
