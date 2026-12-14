# Encore: Event Ticket Booking System

A full-stack event ticket booking application built test-first as a TDD kata: a React + TypeScript frontend, an Express + TypeScript REST API, and PostgreSQL through Prisma.

![Discover page](docs/screenshots/discover-desktop.png)

## Project overview

Encore lets people browse upcoming events, filter them, and book tickets. Admins create and manage events.

- **USER:** registers, logs in, searches and filters upcoming events, books 1 to 10 tickets, sees their booking history, and cancels bookings before the event starts.
- **ADMIN:** creates, edits and deletes events, and adds seats. Admins can also book like any user. The only way to create an admin is the seed script.

The design and every decision on unclear requirements are written up in [docs/BLUEPRINT.md](docs/BLUEPRINT.md) (decisions D-1 to D-20).

## Problem statement

A ticketing system has to stay correct while many people book at once: no event may ever sell more seats than it has, and a cancellation must release seats exactly once. It also has to enforce roles on the server, keep money exact, and reject bad input with clear errors. The client has to be usable and accessible on phones and desktops, by mouse, keyboard and screen reader.

## Key features

- **Accounts:** register and log in with a JWT; public registration can only ever create a USER. The session survives a page reload (`GET /auth/me`).
- **Discover:** a paginated list of upcoming events.
  - Search by name or venue (case-insensitive), and filter by category, date range and price range; filters combine with AND.
  - Four sort orders.
  - Filters live in the URL, so a search can be shared and Back works.
- **Event details and booking:** a ticket selector limited to 1 to 10 and to the seats left. The total is computed exactly, and the live seat count updates after booking.
- **My bookings:** upcoming and past bookings, cancellation with a confirmation dialog, and seats released on cancel.
- **Admin dashboard:** create and edit events (only changed fields are sent), add seats, and delete events (refused while bookings exist).
- **Concurrency safety:** atomic conditional SQL updates with database CHECK constraints, proven by tests that race many requests against a real database.
- **API documentation:** OpenAPI 3.1 at `/api/docs`, served with Swagger UI.
- **Accessibility:** axe checks on every page, keyboard-only flows checked, live regions for results, and WCAG AA colour contrast.

## Technology stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 8, Axios, React Hook Form, Zod, Lucide React |
| Backend | Node.js 20+, Express 5, TypeScript, Zod, JWT (`jsonwebtoken`), bcrypt, Swagger UI (OpenAPI 3.1) |
| Database | PostgreSQL 17 (Docker), Prisma 7 with migrations |
| Testing | Vitest, Supertest, React Testing Library, jsdom, axe-core; a separate PostgreSQL database for integration tests |
| Tooling | ESLint, Prettier, dotenv, Git |

Recharts was not used: the app has no analytics that would need a chart.

## Application architecture

```
React SPA (Vite, port 5173) --/api (Vite proxy)--> Express API (port 4000) --Prisma--> PostgreSQL
pages -> hooks -> api/* (Axios)                    routes -> middleware -> controllers -> services -> Prisma
```

**Backend (`backend/src`):** each layer has one job.

| Folder | Job |
|---|---|
| `routes/` | Maps URLs to handlers. `validate()` checks params, query and body with strict Zod schemas. |
| `middleware/` | `authenticate` checks the JWT. `authorize('ADMIN')` checks the role. One error handler turns every error into the JSON envelope. |
| `controllers/` | Turns HTTP into service calls and back. |
| `services/` | The business rules. |
| `schemas/` | The Zod schemas. |

- **Seat changes** are single conditional SQL statements, explained under Business rules.
- **Response envelope:** `{ success, message, data, meta?, errors? }`. Money is sent as decimal strings, never floats.

**Frontend (`frontend/src`):**

| Folder | Contents |
|---|---|
| `pages/` | Route screens. |
| `components/` | `ui/` primitives (Button, Modal, ConfirmDialog, TextField, Pagination) and feature components. |
| `hooks/` | Data hooks. They ignore stale responses. |
| `api/` | The Axios client. It adds the token, turns errors into a typed `ApiError`, and logs out on a 401. |
| `contexts/` | Auth and toasts. |
| `routes/` | The route table, guards, and focus and scroll handling on page changes. |
| `validation/` | Zod schemas that mirror the backend's. |

The login, sign-up and admin pages are loaded on demand, so browsing and booking never download the form libraries.

## Database schema

Prisma schema: [backend/prisma/schema.prisma](backend/prisma/schema.prisma). Migrations: `backend/prisma/migrations`.

| Table | Key columns | Notes |
|---|---|---|
| `users` | `id` (UUID), `name`, `email` (unique), `passwordHash`, `role` (`USER`/`ADMIN`, default USER) | The hash is never returned by the API |
| `events` | `id`, `eventCode` (unique, upper-cased), `name`, `venue`, `category` (enum), `description`, `eventDate` (timestamptz), `ticketPrice` (decimal 10,2), `totalSeats`, `availableSeats` | Indexed on date, category + date, and price |
| `bookings` | `id`, `userId`, `eventId`, `tickets`, `ticketPriceAtBooking`, `totalPrice`, `status` (`CONFIRMED`/`CANCELLED`), `bookedAt`, `cancelledAt` | Foreign keys use `ON DELETE RESTRICT`, so booking history can't be silently deleted |

The database itself enforces the core invariants with CHECK constraints, added to the migration by hand because Prisma can't express them:
- `totalSeats > 0`
- `0 <= availableSeats <= totalSeats`
- `ticketPrice >= 0`
- `tickets > 0`
- `totalPrice = tickets * ticketPriceAtBooking`

Each booking stores the price it was booked at, so a later price change doesn't alter it.

## API endpoints

Base URL: `http://localhost:4000/api`. Interactive documentation: **`/api/docs`**, raw spec at `/api/docs/openapi.json`.

| Method | Path | Auth | Success | Main errors |
|---|---|---|---|---|
| POST | `/auth/register` | none | 201 `{ user, token }` | 400 invalid, 409 email taken |
| POST | `/auth/login` | none | 200 `{ user, token }` | 400, 401 invalid credentials (same message for an unknown email and a wrong password) |
| GET | `/auth/me` | user | 200 `{ user }` | 401 |
| GET | `/events` | none | 200 upcoming events + paging `meta` | 400 bad query |
| GET | `/events/search` | none | 200 filtered upcoming events + `meta` | 400 |
| GET | `/events/:id` | none | 200 event | 400 bad UUID, 404 |
| POST | `/events` | admin | 201 event | 400, 401, 403, 409 duplicate code |
| PUT | `/events/:id` | admin | 200 event | 400, 401, 403, 404, 409 |
| DELETE | `/events/:id` | admin | 200 | 401, 403, 404, 409 has bookings |
| POST | `/events/:id/add-seats` | admin | 200 event | 400, 401, 403, 404 |
| POST | `/events/:id/book` | user | 201 booking | 400, 401, 404, 409 not enough seats / already started |
| GET | `/bookings/me` | user | 200 the user's bookings, with their events | 401 |
| POST | `/bookings/:id/cancel` | user (owner) | 200 booking | 400, 401, 403 not the owner, 404, 409 already cancelled / already started |
| GET | `/health` | none | 200 | none |

**List and search query parameters:**

| Parameter | Values |
|---|---|
| `page` | 1 or more |
| `limit` | 1 to 50 |
| `sortBy` | `eventDate`, `ticketPrice`, `name` or `createdAt` |
| `sortOrder` | `asc` or `desc` |
| `name`, `venue` | Case-insensitive contains |
| `category` | One category |
| `startDate`, `endDate` | ISO date-times |
| `minPrice`, `maxPrice` | Prices |

Ranges are checked: start must not be after end, and min must not exceed max.

## Authentication and authorization

- Passwords are hashed with **bcrypt** (configurable cost, 12 by default).
  - The policy is 8 to 72 bytes (bcrypt's input limit), with at least one letter and one digit.
  - Emails are trimmed and lower-cased.
- Login returns a **JWT** signed with `JWT_SECRET`, carrying the user id and role, and expiring after `JWT_EXPIRES_IN` (1h by default).
- Clients send `Authorization: Bearer <token>`.
- `authenticate` rejects tokens that are missing, malformed or expired, and tokens whose user no longer exists, with **401**. `authorize('ADMIN')` returns **403** for other roles.
- Public registration **always creates a USER**: request schemas are strict, so a smuggled `"role": "ADMIN"` is rejected with 400 (tested).
- The only way to create an ADMIN is `npm run db:seed`, which takes its credentials from environment variables.
- The frontend stores the token in `localStorage` and restores the session on load. It logs out automatically on a 401 for the current token.
  - Route guards only shape the UI: the API enforces every rule itself.

## Business rules

The blueprint's decisions D-1 to D-20 define these; each one is pinned by tests.

| Rule | Where it's enforced |
|---|---|
| Lists show only **upcoming** events (`eventDate > now`). An event has "started" once its date has passed. | service queries |
| Event codes are 3 to 20 characters (`A-Z 0-9 -`), upper-cased, and **unique** (409). | Zod + unique index |
| New and updated event dates must be in the future. | Zod |
| Seats are never oversold. Booking is one conditional `UPDATE ... SET availableSeats = availableSeats - n WHERE id = ? AND availableSeats >= n AND eventDate > now()`; if no row is updated, the API returns 409. | SQL + CHECK constraint |
| 1 to 10 tickets per booking; users may book the same event more than once. | Zod + UI |
| Booking stores the price at the time of booking; `totalPrice = tickets × price`. | service + CHECK |
| Only the owner can cancel (otherwise 403); only CONFIRMED bookings, and only before the event starts (409). Seats are restored **exactly once**, through a conditional status change in a transaction. | SQL + transaction |
| `PUT` cannot change capacity. `add-seats` raises total and available seats together. | Zod (strict) |
| An event that has any bookings (even cancelled ones) **cannot be deleted** (409). | service + `ON DELETE RESTRICT` |
| Money is a decimal in the database and a string in JSON; the frontend multiplies in whole paise. | Prisma Decimal + utils |

Concurrency is proven against a real PostgreSQL database:
- 20 users racing for 5 seats: exactly 5 succeed.
- 20 identical requests from one user.
- 5 and 10 simultaneous cancels of one booking: seats are restored once.
- Bookings and cancellations racing each other: the seat counts stay consistent.

## TDD methodology

Every feature followed **red → green → refactor → commit**:

1. Write tests for the next behaviour and run them to see them fail for the expected reason.
2. Commit them on their own, marked `(red)` (39 such commits).
3. Write the least code that makes them pass, and commit that.
4. Refactor with the tests green.

The git history shows this order; see `git log --oneline`. Commits use Conventional Commit prefixes, and every AI-assisted commit has a `Co-authored-by` trailer.

| Area | How it's tested |
|---|---|
| Backend unit | Schemas, utilities, middleware and services. |
| Backend integration | Supertest against the real app and a real, isolated PostgreSQL database on port 5433. Migrations are applied automatically and the tables are reset between tests. |
| Frontend | React Testing Library drives the real route table and the real API modules, with a scripted fake HTTP adapter in place of the network. |

Checks beyond the test suite:
- **Mutation checks:** rules were deliberately broken one at a time to confirm a test fails.
- **axe** accessibility checks on every page.
- **Browser runs** against the real backend, which found bugs that unit tests had missed: a logout redirect race, focus loss, and a horizontal overflow on the admin page on phones.

## Running the tests

Start the database containers first (see setup below). Then:

```bash
# Backend (needs the db-test container on port 5433)
cd backend
npm test                  # all tests
npm run test:unit
npm run test:integration
npm run test:coverage
npm run typecheck
npm run lint
npm run format:check

# Frontend (no database needed)
cd frontend
npm test
npm run test:coverage
npm run typecheck
npm run lint
npm run format:check
```

## Actual test results

From the final verification run on 2026-12-13. Full output: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

| | Backend | Frontend |
|---|---|---|
| Tests | **233 / 233 passed** (23 files) | **228 / 228 passed** (27 files) |
| Coverage (lines / branches) | 99.32% / 96.50% | 98.40% / 95.82% |
| Type check, ESLint, Prettier | pass | pass |
| Production build | pass | pass (main bundle 430 kB, 138 kB gzipped) |

## Setup on a fresh machine

**Requirements:** Node.js 20+ (developed on Node 24), npm, Docker Desktop (for PostgreSQL), and Git.

### Database setup

```bash
docker compose up -d          # db (port 5432, dev data) and db-test (port 5433, in-memory, for tests)
```

The containers use local throwaway credentials (`ticketing`/`ticketing`). To use your own PostgreSQL instead, point `DATABASE_URL` at it.

### Backend setup

```bash
cd backend
npm ci                        # also runs `prisma generate`
cp .env.example .env          # then edit .env (see below)
npm run db:deploy             # apply all migrations (use `npm run db:migrate` while changing the schema)
npm run db:seed               # create the admin account and 12 sample events
npm run dev                   # http://localhost:4000/api, docs at http://localhost:4000/api/docs
```

For production: `npm run build`, then `npm start`.

### Frontend setup

```bash
cd frontend
npm ci
cp .env.example .env          # VITE_API_URL=/api works as-is in development
npm run dev                   # http://localhost:5173 (proxies /api to port 4000)
```

For production: `npm run build` writes `dist/`. Serve it as static files, and set `VITE_API_URL` to the API's URL when the API is on another host.

### Environment variables

**Backend** (`backend/.env`; the template is [backend/.env.example](backend/.env.example), and the real `.env` is gitignored):

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test` or `production` |
| `PORT` | API port (4000) |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signing secret, **at least 32 random characters**. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `1h` |
| `CORS_ORIGIN` | Allowed frontend origin(s), exact and comma-separated, e.g. `http://localhost:5173` or `https://your-app.vercel.app,https://www.your-domain.com`. No wildcards. |
| `BCRYPT_SALT_ROUNDS` | 4 to 15 (default 12) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by the seed to create the admin. Choose your own strong password. |

The tests do not read `.env`: `vitest.config.ts` sets its own test-only values and points `DATABASE_URL` at the test container.

**Frontend** (`frontend/.env`, template [frontend/.env.example](frontend/.env.example)): `VITE_API_URL`, the API base URL (default `/api`).

### Seeding

```bash
cd backend && npm run db:seed
```

The seed creates or updates the ADMIN from the `ADMIN_*` variables; this is the only way to get an admin account. It also adds 12 sample events across all categories, dated relative to today, so they are always upcoming. One is free, one is sold out and one is nearly sold out.

It is safe to run again: it upserts, and never deletes or resets data. Log in as the admin with the email and password you set in `.env`.

## Deployment (Vercel + Render + managed PostgreSQL)

The repository is ready to deploy: [`render.yaml`](render.yaml) describes the API service and [`frontend/vercel.json`](frontend/vercel.json) the static site.
- **Rehearsal:** the production path was run locally against an empty PostgreSQL database. Migrations applied, the seed ran, and the compiled server started in production mode. Health, docs, CORS and admin login all worked.
- **Status:** the app has not been deployed yet; no live URLs exist.

Deploy in this order: database, then API, then frontend, then set CORS on the API.

### 1. PostgreSQL (Neon or Render PostgreSQL)

- **Neon:** create a project, then copy the connection string. It looks like `postgresql://USER:PASSWORD@HOST/DB?sslmode=require`.
- **Render PostgreSQL:** create a database in the same region as the API. Copy the **Internal Database URL** for the API, and the **External Database URL** for seeding from your machine.

### 2. Backend API on Render

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository. Render reads `render.yaml`.
   - Alternatively, create a **Web Service** by hand with the same settings: root directory `backend`, build command `npm ci --include=dev && npm run build`, start command `npm run db:deploy && npm start`, health check path `/api/health`.
3. Enter the values Render asks for:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | The connection string from step 1 |
   | `CORS_ORIGIN` | Your Vercel URL, e.g. `https://your-app.vercel.app`. Use a placeholder for now and fix it in step 4. |
   | `ADMIN_EMAIL` | The admin's email |
   | `ADMIN_PASSWORD` | A new strong password: 8 to 72 characters, with a letter and a number |
   | `JWT_SECRET` | Generated by Render automatically (or set your own random value of 32+ characters) |
   | `NODE_ENV`, `JWT_EXPIRES_IN`, `BCRYPT_SALT_ROUNDS`, `ADMIN_NAME`, `NODE_VERSION` | Pre-filled from `render.yaml` |

4. Deploy. Every start runs `prisma migrate deploy`, which applies any pending migrations and does nothing otherwise.
5. Check `https://<your-api>.onrender.com/api/health` (expect `{"success":true,...}`) and the API docs at `/api/docs`.
6. **Create the admin and sample events once.**
   - From your machine, run the commands below. Use the database's *external* URL, and give every value explicitly so nothing is read from your local `.env`:

     ```bash
     cd backend
     npm ci
     DATABASE_URL="<external connection string>" JWT_SECRET="<any 32+ random characters>" \
       ADMIN_NAME="Site Admin" ADMIN_EMAIL="<admin email>" ADMIN_PASSWORD="<admin password>" \
       npm run db:seed
     ```

     The seed validates the same configuration as the API, so it needs a `JWT_SECRET` of 32+ characters too; it doesn't sign anything with it. On Windows PowerShell, set each variable first, e.g. `$env:DATABASE_URL="..."`, then run `npm run db:seed`.
   - On a paid Render plan you can instead run `npm run db:seed` from the service's **Shell** tab.

### 3. Frontend on Vercel

1. In Vercel, choose **Add New → Project**, import the repository, and set **Root Directory** to `frontend`. Vercel detects Vite; `vercel.json` sets the build to `npm run build` and the output to `dist`.
2. Add the environment variable `VITE_API_URL=https://<your-api>.onrender.com/api` for Production (and Preview if you use it). It is built into the bundle, so set it **before** deploying.
3. Deploy. `vercel.json` rewrites every path to `index.html`, so reloading deep links such as `/bookings` works.

### 4. Connect them

1. Set the API's `CORS_ORIGIN` on Render to the exact Vercel URL(s): no trailing slash, comma-separated if there are several. Then redeploy the API.
2. Check the deployed app: register, book, cancel, log in as the admin, create an event, and reload a deep link.

**Notes:**
- Render's free web services sleep when idle, so the first request after a pause can take several seconds.
- Never commit real values. `.env` files are gitignored, and `render.yaml` holds no secrets.

## Screenshots

Captured from the running app (local dev servers with seeded data) on 2026-12-13.

| Discover (desktop) | Event details (desktop) |
|---|---|
| ![Discover](docs/screenshots/discover-desktop.png) | ![Event details](docs/screenshots/event-details-desktop.png) |

| My bookings (desktop) | Admin dashboard (desktop) |
|---|---|
| ![My bookings](docs/screenshots/my-bookings-desktop.png) | ![Admin dashboard](docs/screenshots/admin-dashboard-desktop.png) |

| Log in | Sign up |
|---|---|
| ![Log in](docs/screenshots/login-desktop.png) | ![Sign up](docs/screenshots/register-desktop.png) |

| Discover (phone, 375 px) | Event details (phone) | My bookings (phone) |
|---|---|---|
| ![Discover on a phone](docs/screenshots/discover-mobile.png) | ![Event details on a phone](docs/screenshots/event-details-mobile.png) | ![My bookings on a phone](docs/screenshots/my-bookings-mobile.png) |

## My AI Usage

### 1. Which AI tools were used

- **Claude Code** (model: Claude Opus 5.5), in the Claude desktop app's Code tab. It was one session on 13–14 December 2026; the app automatically summarised it twice when its context filled up.
- The prompts I gave it are in [`prompts/`](prompts/), copied verbatim from the session record.

### 2. Which tasks each tool helped with

I started each phase from the master prompt, and Claude Code carried it out:

| Area | Work |
|---|---|
| Planning (Phase 0) | Analysed the requirements and wrote the blueprint ([docs/BLUEPRINT.md](docs/BLUEPRINT.md)): 20 decisions on unclear requirements, the schema, the API contract, the concurrency strategy and the roadmap. |
| Backend (Phases 1–5) | Express API, Prisma schema and migrations, JWT authentication and roles, events, the booking engine with concurrency tests, and the OpenAPI docs. |
| Frontend (Phases 6–9) | React app, forms, booking flow, admin dashboard, accessibility and responsive fixes. |
| Verification | Ran the tests, type checks, lint and builds after each change, and drove the real app in a browser against the real backend. |
| Docs and deployment | README, test report, screenshots, and the Vercel and Render configuration. |
| Git | Made every commit, each with an AI co-author trailer. |

### 3. How AI-generated code was reviewed and tested

- **Tests first:** every behaviour has tests that were run and **seen failing** before the code was written. The 39 `(red)` commits in the history record this.
- **Evidence:** nothing was accepted as passing without command output. The final numbers in [docs/TEST_REPORT.md](docs/TEST_REPORT.md) come from that output.
- **Mutation checks:** rules were deliberately broken one at a time to prove the tests catch them. Tests caught 14 of 15 frontend mutants; the survivor turned out to be equivalent code.
- **Repeated runs:** these exposed two flaky frontend tests, which checked results before React had updated. They now wait for the update.
- **Browser runs** against the real backend and database found bugs the unit tests had missed. Each was reproduced by a failing test before it was fixed.
- **Production rehearsal:** the production deploy was rehearsed on an empty database before handing deployment over.

### 4. Which implementation decisions were made independently

These came from me and set the direction for the AI:
- **The requirements:** the stack, the two roles, and the security rule that public sign-up always creates a USER, while ADMINs come only from a seed script.
- **The process rules:** strict TDD, the AI co-author trailer, no secrets in Git, and no claims without proof.
- **Approval before code:** the Phase 0 blueprint was approved before any code was written, and each phase was started only after the previous one was checked.
- **Scope:** I stopped Phase 9 polishing to move to finalization.
- **Hosting:** I chose Vercel for the frontend, Render for the API and Neon for PostgreSQL.

### 5. How AI helped identify bugs and edge cases

- **Edge cases covered by tests:**
  - 20 users racing for 5 seats.
  - Simultaneous cancels of one booking.
  - Double clicks, and sessions expiring mid-booking.
  - Lookups by inherited object names such as `?sort=constructor`.
  - The 72-byte bcrypt limit with emoji, and timezone date boundaries.
  - NUL bytes and oversized request bodies.
- **Real bugs found and fixed:**
  - A logout redirect race.
  - Lookups that accepted inherited object keys.
  - Keyboard focus lost on page changes, busy buttons and cancels.
  - Accessibility errors: heading order, landmarks and an invalid list.
  - The admin page scrolling sideways on phones.
  - A Render config that defaulted to a paid plan.

### 6. What I learned from using AI

- **Planning first paid off.** Settling the unclear requirements up front, before any code, meant every rule could be tested and nothing was ambiguous later.
- **Tests that are seen failing are the real safety net.** Passing tests alone weren't enough: a logout bug passed its unit test and only appeared in the real browser.
- **AI output needs checking against reality.** Library behaviour had to be confirmed against the versions actually installed, and deployment defaults against what the host really does; the paid Render plan is an example.
- **Clear, phased instructions give better results** than one large request, and each phase is easier to review.

### 7. Limitations of AI-generated suggestions

- **Passing unit tests weren't enough:** some bugs only showed up in a real browser.
- **The first fix was sometimes wrong:** awaiting navigation before logout, for example, didn't fix the race, so fixes were re-checked in the running app.
- **Some generated tests were flaky or misnamed** at first, and had to be found and corrected.
- **Defaults were sometimes assumed rather than checked:** the first `render.yaml` didn't set a plan, so Render chose a paid one.
- **It can't judge priorities:** when to stop polishing and ship was my call.

## Known limitations

- **Session storage:** the JWT is kept in `localStorage` (readable by injected scripts, though React escapes all output). There are no refresh tokens; after the expiry (1h) the user logs in again.
- **Capacity:** it can only be increased (`add-seats`), not reduced.
- **Past events:** the admin dashboard lists upcoming events only, so there is no UI to manage past ones.
- **No payments, email confirmations or idempotency keys:** a user may intentionally book the same event twice.
- **Back to Discover:** this restores the scroll position only partly, because the list is fetched again after the browser restores it.
- **Scope of testing:** the app was checked in Chromium-based browsers (Edge and Chrome) only, with automated accessibility checks plus a manual keyboard pass. It wasn't tested with a real screen reader.
- **Deployment:** it is configured for Vercel and Render and rehearsed locally, but not deployed yet.

## Future improvements

- httpOnly SameSite cookies with CSRF protection, and refresh tokens.
- Route loaders or a data cache, for instant Back navigation and full scroll restoration.
- Capacity reduction (with a check against seats already sold) and soft-deleting or archiving events.
- Idempotency keys for booking, and email confirmations.
- End-to-end browser tests (Playwright) in CI, with screen-reader testing.
- A CI pipeline running tests, linting, builds and migrations against a database service, plus deployment with managed PostgreSQL.
