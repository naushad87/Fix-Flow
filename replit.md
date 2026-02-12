# FixFlow v1.4 — Facility Issue Management System

## Overview
FixFlow is a multi-role facility issue management system. It tracks facility issues through a defined workflow from reporting to resolution. Uses local username/password authentication with SHA-256 hashing.

## Tech Stack
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL (Neon-backed via Replit)
- **ORM:** Drizzle ORM
- **Frontend:** React + Vite + Tailwind CSS + shadcn/ui
- **Auth:** Local username/password with express-session (connect-pg-simple for session store)
- **File Uploads:** Multer
- **Routing:** wouter

## Default Login Credentials

| Username | Password | Role | Department |
|----------|----------|------|------------|
| admin | admin | Super Admin | — |
| sec_head | pass123 | Security Head | security |
| sec_staff1 | pass123 | Security Staff | security |
| maint_head | pass456 | Maintenance Head | maintenance |
| team_elec | pass789 | Team Member | electrical |
| team_plumb | pass789 | Team Member | plumbing |
| team_hvac | pass789 | Team Member | hvac |

## Role Workflow
```
Security Staff → Reports issue (photo + scribble)
     ↓
Security Head → Notifies team ("Check location")
     ↓
Maintenance Head → Verifies & assigns to department/team
     ↓
Team Member → Updates status + resolution photo
     ↓
Super Admin → Closes issue
```

## Issue Statuses
open → notified → assigned → in_progress → resolved → closed

## Project Structure
```
├── client/src/
│   ├── pages/Login.tsx      # Login page
│   ├── pages/Dashboard.tsx  # Main dashboard (issues, admin, modals)
│   ├── hooks/use-auth.ts    # Local auth hook
│   ├── lib/queryClient.ts   # React Query setup
│   └── index.css            # Dark theme with orange accent
├── server/
│   ├── routes.ts            # All API routes (auth, issues, users, etc.)
│   ├── storage.ts           # Database storage interface
│   ├── db.ts                # Drizzle + PostgreSQL pool
│   └── index.ts             # Express server setup
├── shared/
│   ├── schema.ts            # Drizzle schema (issues, activity_log)
│   ├── models/auth.ts       # Users + sessions tables
│   └── routes.ts            # Zod schemas for API validation
```

## API Endpoints
- POST /api/login, POST /api/logout, GET /api/me
- GET /api/issues, GET /api/issues/:id, POST /api/issues (multipart)
- POST /api/issues/:id/notify, POST /api/issues/:id/verify
- POST /api/issues/:id/update-status (multipart)
- GET /api/issues/:id/log, GET /api/stats
- GET /api/departments, GET /api/team-members
- GET/POST/PUT/DELETE /api/users, POST /api/users/:id/reset-password
- POST /api/reset-db

## Design
- Dark theme with orange accent (#f97316)
- Font: Outfit (display), Inter (body)
- Uses shadcn/ui components throughout

## Recent Changes
- 2026-02-12: Complete rebuild from Replit Auth to local auth with 5 roles and full issue workflow
