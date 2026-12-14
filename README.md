# Campus Foodies

A full-stack campus food-safety and restaurant-monitoring platform for universities.
Students discover verified campus outlets and file hygiene grievances; outlets manage their
menu, suppliers and public profile; the Food Safety & Monitoring Unit runs inspections and
collects evidence; the Student Affairs Office administers users and approvals.

Originally a static HTML/CSS/JS mockup, the project is now a **MERN** application
(MongoDB, Express, React, Node.js) with a REST API, JWT authentication, four role-based
portals and a documented data model.

---

## Table of contents

- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Demo accounts](#demo-accounts)
- [Available scripts](#available-scripts)
- [Roles and portals](#roles-and-portals)
- [Environment variables](#environment-variables)
- [API overview](#api-overview)
- [Testing](#testing)
- [Production build and single-service deployment](#production-build-and-single-service-deployment)
- [Troubleshooting](#troubleshooting)

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js 18+ |
| API | Express 5, Mongoose 9 (MVC: routes → controllers → models) |
| Database | MongoDB (local `mongod` or Atlas) |
| Auth | JWT bearer tokens, `bcryptjs` password hashing, four roles |
| Uploads | `multer` to `backend/uploads`, served at `/uploads/*` |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, `axios`, `lucide-react` |
| Lint | ESLint 9 flat config with `eslint-plugin-react` and `eslint-plugin-react-hooks` |

---

## Repository layout

```
campus-foodies/
├── backend/                  Express + Mongoose API
│   ├── config/               Environment loading and shared constants
│   ├── controllers/          Request handlers grouped by domain
│   ├── middleware/           Auth, role guard, error handling, uploads
│   ├── models/               Mongoose schemas
│   ├── routes/               Express routers mounted under /api
│   ├── scripts/              seed.js, api-test.js
│   ├── uploads/              User-uploaded inspection evidence and outlet photos
│   ├── app.js                Express app (middleware, routes, SPA fallback)
│   └── server.js             Entry point; connects Mongo then listens
├── frontend/                 React SPA
│   ├── src/components/       Shared UI primitives (StatCard, Modal, States, …)
│   ├── src/context/          AuthContext (session, roles, portal routing)
│   ├── src/layouts/          PublicLayout, DashboardLayout, RoleGuard
│   ├── src/pages/            Landing, auth, profile, and the four role portals
│   ├── src/services/         axios instance and typed endpoint wrappers
│   └── src/utils/            Navigation config, formatters, helpers
├── docs/
│   ├── API.md                Full REST reference
│   └── DATABASE.md           Schema reference with a Mermaid ER diagram
├── legacy/                   Original static mockup, kept for reference
└── package.json              Root orchestration scripts
```

---

## Prerequisites

- **Node.js 18 or newer** (with npm).
- **MongoDB** reachable from your machine. Either:
  - a local server (`mongodb://127.0.0.1:27017/campus_foodies`), or
  - a MongoDB Atlas cluster connection string.

Verify MongoDB is listening before you start:

```powershell
Test-NetConnection -ComputerName 127.0.0.1 -Port 27017
```

On Windows, MongoDB usually runs as the `MongoDB` service:

```powershell
Get-Service MongoDB
```

---

## Getting started

From the repository root:

```powershell
# 1. Install dependencies for the root, backend and frontend
npm run install:all

# 2. Install the root dev dependency (concurrently) if you have not already
npm install

# 3. Create the backend environment file
Copy-Item backend\.env.example backend\.env

# 4. Seed the database (wipes existing Campus Foodies data first)
npm run seed:fresh

# 5. Start the API (:5000) and the Vite dev server (:5173) together
npm run dev
```

Then open <http://localhost:5173>.

The Vite dev server proxies `/api` and `/uploads` to `http://localhost:5000`, so the
frontend always uses relative URLs — there is no `frontend/.env` and none is required.

> If you skip `seed:fresh`, the app still runs but every list is empty. Seeding is the
> fastest way to see realistic data in all four portals.

---

## Demo accounts

`npm run seed:fresh` creates six accounts. **Every account uses the password `Campus@123`.**

| Role | Email | Lands on |
| --- | --- | --- |
| Student | `student@campus.edu` | `/student` |
| Student | `nusrat@campus.edu` | `/student` |
| Outlet owner | `owner@campus.edu` | `/owner` |
| Outlet owner | `owner2@campus.edu` | `/owner` |
| Monitoring officer | `monitoring@campus.edu` | `/monitoring` |
| Administrator | `admin@campus.edu` | `/admin` |

Seeding also creates 5 outlets, 15 menu items, 4 reviews, 3 complaints (grievances),
3 inspections, 3 offers and 6 suppliers.

Registering a new **monitoring** or **admin** account additionally requires the authority
secret code (`AUTHORITY_SECRET_CODE`, default `UNI-AUTH-2026`).

---

## Available scripts

Run these from the repository root.

| Script | What it does |
| --- | --- |
| `npm run install:all` | Installs backend and frontend dependencies |
| `npm run dev` | Runs the API and Vite dev server concurrently |
| `npm run dev:backend` | API only, with `nodemon` reload |
| `npm run dev:frontend` | Vite dev server only |
| `npm run seed` | Seeds demo data (keeps existing data) |
| `npm run seed:fresh` | Wipes and reseeds the database |
| `npm run test:api` | Runs the end-to-end API smoke suite (server must be running) |
| `npm run build` | Production build of the frontend into `frontend/dist` |
| `npm start` | Starts the API in production mode from `backend/` |

Inside `frontend/`:

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on :5173 |
| `npm run build` | Production bundle |
| `npm run preview` | Serves the built bundle on :4173 |
| `npm run lint` | ESLint over the frontend source |

---

## Roles and portals

The JWT carries the user's role, and `RoleGuard` restricts each route tree.

- **Student** (`/student`) — discover outlets and safety grades, submit and track
  grievances, write reviews, browse offers.
- **Outlet owner** (`/owner`) — a Facebook-style restaurant profile and a management
  dashboard (see below).
- **Monitoring officer** (`/monitoring`) — triage grievances and evidence, record
  inspections, maintain safety grades and supplier audits.
- **Administrator** (`/admin`) — approve or reject outlet registrations, manage users and
  roles, view reports, adjust platform settings.

### Restaurant owner profile system

Every owner is an individual account (`role: "owner"`). Their outlets are linked by
`Restaurant.owner_id`, and the API takes that from the signed-in user's token, never from
the request body, so Owner A can never see or change Owner B's outlet, posts, menu or media.
An owner registers outlets through the normal flow; an admin approves each one before
students can see it.

| Owner portal page | What it does |
| --- | --- |
| Overview (`/owner`) | Real counts from MongoDB: profile views, posts, food items, reviews, average rating, active offers, food safety status, open complaints |
| My restaurant profile (`/owner/public-profile`) | Opens the public profile students see (`/restaurants/:id`), with owner-only edit controls |
| Edit profile (`/owner/profile`) | Cover photo and profile picture (upload, change, remove), Facebook-style cover **Reposition** (drag or slider, saved as `cover_position`), name, bio, address, contact, hours, map location |
| Posts (`/owner/posts`) | Create, edit and delete posts with up to 6 photos/videos each, with an upload progress bar |
| Media gallery / Official photos | Every post attachment in one place; the outlet's official gallery photos |
| Food menu | Add, edit and delete items with photo, price, category and Available/Unavailable status |
| Reviews, Complaints, Offers, Food safety, Suppliers | Existing management pages |
| Notifications, Account settings | Shared pages: notification history with unread badge; personal details, password, email and account deletion |

Changing the outlet name, trade licence or gate on an approved outlet sends it back to the
admin for re-review. Changing a password signs out every other session.

**Media storage.** Uploads are saved on the API server's disk in `backend/uploads/` and
served from `/uploads`. Each file's type is checked against its content, the stored
extension comes from that type, and the folder is served with `nosniff` and a sandbox
policy. Removing or replacing media, or deleting a post or outlet, deletes the files. Disk
storage persists across restarts on a normal server. It does **not** persist on hosts with
ephemeral disks (Render free tier, Heroku): those need object storage such as Cloudinary or
S3, which is not configured in this project and would need its own credentials.

**Email changes** require the current password. No confirmation email is sent, because no
mail provider (SMTP) is configured; add one before relying on email ownership checks.

Visitors without a session see the public landing page, the outlet directory on that page
(search plus a card grid), individual outlet profiles at `/restaurants/:id`, and the
registration/login screens. Grievance tickets are tracked inside the student portal under
"My complaints".

---

## Environment variables

All backend configuration lives in `backend/.env` (copied from `backend/.env.example`).

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` enables static serving of `frontend/dist` |
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/campus_foodies` | Local or Atlas connection string |
| `JWT_SECRET` | — | **Change this.** Long random string |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `AUTHORITY_SECRET_CODE` | `UNI-AUTH-2026` | Required to register monitoring/admin accounts |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated allowed origins for `/api` |
| `TRUST_PROXY` | `loopback` | Express `trust proxy`. Set `1` behind one hosted reverse proxy so rate limits see real client IPs; never `true` |
| `AUTH_RATE_LIMIT_WINDOW_MINUTES` | `15` | Window for the `/api/auth` brute-force limits |
| `AUTH_RATE_LIMIT_LOGIN_MAX` | `10` | Failed sign-ins per IP per window |
| `AUTH_RATE_LIMIT_REGISTER_MAX` | `20` | Registrations per IP per window |
| `AUTH_RATE_LIMIT_AUTHORITY_MAX` | `20` | Authority-code checks per IP per window |
| `UPLOAD_MAX_FILE_SIZE_MB` | `5` | Per-image upload limit |
| `UPLOAD_MAX_VIDEO_SIZE_MB` | `25` | Per-video upload limit (post media) |
| `UPLOAD_MAX_POST_MEDIA` | `6` | Photos/videos per post |
| `CHATBOT_*` | blank | Optional external chatbot; blank uses the built-in database-aware assistant |

---

## API overview

Base path `/api`. Every response uses the envelope `{ success, message?, data }`.

| Group | Representative endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Restaurants | `GET /api/restaurants`, `GET /api/restaurants/:id`, owner CRUD |
| Menu / offers | `/api/restaurants/:id/menu`, `/api/offers`, `/api/menu` |
| Reviews | `GET/POST /api/reviews`, owner replies |
| Complaints | `GET/POST /api/complaints`, status transitions, attachments |
| Inspections | `GET/POST /api/inspections`, evidence upload |
| Suppliers | `GET/POST /api/suppliers`, audit status |
| Admin | user role assignment, outlet approval/rejection, reports, settings |
| Health | `GET /api/health` |

See [docs/API.md](docs/API.md) for the complete reference and
[docs/DATABASE.md](docs/DATABASE.md) for the schema.

Authenticate by sending `Authorization: Bearer <token>`.

---

## Testing

Start the API first, then run the smoke suite from another terminal:

```powershell
npm run dev:backend     # terminal 1
npm run test:api        # terminal 2
```

`backend/scripts/api-test.js` exercises **218 checks** across authentication, every CRUD
route, role authorisation, validation failures and the health endpoint. That includes an
end-to-end run of the owner profile system with three accounts (Owner A, Owner B and a
student): real image and video uploads, cross-account access attempts, public profile
views, notifications, dashboard metrics and account settings. A clean run ends with
`All API checks passed.`

The login rate limiter (10 failed sign-ins per IP per 15 minutes) also applies to the
suite, which makes a few deliberate failed logins per run. A second run within 15 minutes
against the same API process can exhaust it. The suite checks this before it writes
anything and stops with a clear message; restart the API or raise
`AUTH_RATE_LIMIT_LOGIN_MAX` in `backend/.env` for local testing.

The suite writes throwaway records (a review, a complaint, an inspection, two scratch
outlets with their posts and uploaded files) and then rolls them back, so running it repeatedly leaves the seeded demo data exactly as it found it.
Inspections are an append-only audit trail with no delete endpoint, so when `API_URL`
points at localhost the rollback also tidies the database directly — the run prints a
`Restore` section confirming this. Point `API_URL` at a remote host and that step is
skipped with a notice, leaving cleanup to HTTP only.

Frontend checks:

```powershell
npm run build --prefix frontend
npm run lint --prefix frontend
```

---

## Production build and single-service deployment

The Express app can serve the built SPA itself, so the whole product runs as one process:

```powershell
npm run build
$env:NODE_ENV='production'
npm start
```

Then open <http://localhost:5000>. In production mode the API is still mounted at `/api`,
uploads are served from `/uploads`, and any other path falls back to `index.html` so SPA
deep links such as `/student` or `/monitoring/safety` resolve correctly.

Set `NODE_ENV=production`, a strong `JWT_SECRET`, and your real `MONGO_URI` (Atlas) on the
host. Nothing in `frontend/` needs rebuilding per environment because the client always
calls the API on its own origin.

CORS is applied **only to `/api`** and always accepts the server's own origin, so a
single-service deployment works no matter which host or port it is bound to. You do not
have to add the public URL to `CORS_ORIGINS`; only add origins that call the API from a
*different* origin (for example a separately hosted frontend).

---

## Troubleshooting

**`MongooseServerSelectionError` on startup** — MongoDB is not reachable. Start the
service or fix `MONGO_URI`.

**Login succeeds but every list is empty** — the database was never seeded. Run
`npm run seed:fresh`.

**`401 Unauthorized` on a portal route** — the stored token expired or `JWT_SECRET`
changed. Sign out and back in.

**`Your password was changed. Please sign in again.`** — the password was changed from
another session; sign in with the new password.

**Uploads return 404 in production** — `backend/uploads/` must exist and be writable; the
directory is tracked via `backend/uploads/.gitkeep`.

**Tailwind classes have no effect after editing `frontend/src/index.css`** — Tailwind v4
cannot `@apply` a class declared in `@layer components`. Shared primitives such as
`.card`, `.btn` and `.badge` are registered with `@utility` for exactly this reason; keep
that pattern when adding new composable classes.

**Port already in use** — change `PORT` in `backend/.env` and update the proxy target in
`frontend/vite.config.js`.
