# FixFlow v1.4 — Facility Issue Management System

## Overview
FixFlow is a multi-role facility issue management system. It tracks facility issues through a defined workflow from reporting to resolution. Uses local username/password authentication with SHA-256 hashing. Supports purchasing escalation workflow.

## Tech Stack
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL (Neon-backed via Replit)
- **ORM:** Drizzle ORM
- **Frontend:** React + Vite + Tailwind CSS + shadcn/ui
- **Auth:** Local username/password with express-session (connect-pg-simple for session store)
- **File Uploads:** Multer
- **Routing:** wouter

## Departments
CCTV, Civil, MEP, IT, Housekeeping, ST, Security, Purchasing

## Default Login Credentials

| Username | Password | Role | Department |
|----------|----------|------|------------|
| admin | admin | Super Admin | — |
| sec_head | pass123 | Security Head | security |
| sec_staff1 | pass123 | Security Staff | security |
| maint_head | pass456 | Maintenance Head | maintenance |
| purchase_head | pass456 | Purchase Head | purchasing |
| team_cctv | pass789 | Team Member | cctv |
| team_civil | pass789 | Team Member | civil |
| team_mep | pass789 | Team Member | mep |
| team_it | pass789 | Team Member | it |
| team_hk | pass789 | Team Member | housekeeping |
| team_st | pass789 | Team Member | st |

## Role Workflow
```
Security Staff → Reports issue (photo + live camera + scribble)
     ↓
Security Head → Notifies team, can assign/reassign, annotate photos
     ↓
Maintenance Head / Security Head → Verifies & assigns to department/team
     ↓
Team Member → Updates status + resolution photo, OR escalates to Purchasing
     ↓
Purchase Head → Approves (with timeframe) or Rejects purchase request
     ↓
Team Member → Completes work after purchasing
     ↓
Super Admin → Closes issue, generates reports, manages users
```

## Issue Statuses
open → notified → assigned → in_progress → resolved → closed
Also: assigned → escalated_purchasing → purchasing_approved → in_progress → resolved

## Project Structure
```
├── client/src/
│   ├── pages/Login.tsx      # Login page
│   ├── pages/Dashboard.tsx  # Main dashboard (issues, purchasing, reports, admin, notifications)
│   ├── hooks/use-auth.ts    # Local auth hook
│   ├── lib/queryClient.ts   # React Query setup
│   └── index.css            # Dark theme with orange accent
├── server/
│   ├── routes.ts            # All API routes
│   ├── storage.ts           # Database storage interface
│   ├── db.ts                # Drizzle + PostgreSQL pool
│   └── index.ts             # Express server setup
├── shared/
│   ├── schema.ts            # Drizzle schema (issues, purchase_requests, activity_log)
│   ├── models/auth.ts       # Users + sessions tables
│   └── routes.ts            # Zod schemas for API validation
```

## API Endpoints
- POST /api/login, POST /api/logout, GET /api/me
- GET /api/issues, GET /api/issues/:id, POST /api/issues (multipart)
- POST /api/issues/:id/notify, POST /api/issues/:id/verify
- POST /api/issues/:id/reassign, POST /api/issues/:id/scribble
- POST /api/issues/:id/update-status (multipart)
- POST /api/issues/:id/escalate-purchasing
- GET /api/purchase-requests, GET /api/purchase-requests/pending
- POST /api/purchase-requests/:id/approve, POST /api/purchase-requests/:id/reject
- GET /api/issues/:id/log, GET /api/stats
- GET /api/departments, GET /api/team-members
- GET /api/reports/dept-completion, GET /api/reports/dept-completion/export
- POST /api/notifications/weekly
- GET/POST/PUT/DELETE /api/users, POST /api/users/:id/reset-password
- POST /api/reset-db

## Design
- Dark theme with orange accent (#f97316)
- Font: Outfit (display), Inter (body)
- Uses shadcn/ui components throughout

## Recent Changes
- 2026-02-12: Added purchasing escalation workflow (purchase_requests table, approve/reject)
- 2026-02-12: Added 8 departments (CCTV, Civil, MEP, IT, Housekeeping, ST, Security, Purchasing)
- 2026-02-12: Security Head can reassign issues and annotate photos with scribble
- 2026-02-12: Live camera capture for issue reporting and resolution photos
- 2026-02-12: Super Admin reports tab with department completion percentages and CSV export
- 2026-02-12: Weekly notification summary for Security Head
- 2026-02-12: Cross-department visibility for all team members
- 2026-02-12: Smart seed function adds missing users on startup
