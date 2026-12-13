# Event Ticket Booking System — Phase 0 Technical Blueprint

> Status: planning document, written before any implementation code.
> It records the decisions made up front so the commit history, the tests and the
> README can all point back to one source of truth. Decisions marked **(D-n)** are
> referenced from code comments and the README later.

---

## 1. Environment snapshot (checked 2026-12-13)

| Tool | Found | Notes |
|---|---|---|
| Node.js | v24.22.0 | Fine (LTS line). |
| npm | 11.19.1 | We use npm; no pnpm/yarn needed. |
| Git | 2.56.0 | Repo exists on `main`, **no commits yet**. No remote. |
| Docker | 29.9.2 | Installed, **daemon not running** — start Docker Desktop. |
| PostgreSQL / psql | not installed | We run Postgres in Docker instead (see §8). |

---

## 2. Requirements analysis

### 2.1 Functional requirements

| Area | Requirement |
|---|---|
| Auth | Register (always role USER), login, JWT with expiry, `authenticate` + `authorize(role)` middleware, never return `passwordHash`. |
| Admin bootstrap | ADMIN accounts only via seed script. |
| Events | Create / update / delete (admin), list upcoming with pagination + sorting, search by name, venue, category, date range, price range (combinable), add seats (admin). |
| Bookings | Book N tickets (authenticated), list my bookings (with event + status + total), cancel own CONFIRMED booking before event start, restoring seats. |
| Frontend | Discovery/landing, auth pages, event details + booking, my bookings + cancel, admin dashboard. |
| Docs | Swagger/OpenAPI, README (22 sections), `prompts/` with raw AI transcripts, test report with real results. |

### 2.2 Non-functional requirements

- **Correctness under concurrency** — no overselling, no double seat restoration.
- **Data integrity at the DB layer** — unique constraints, FKs, CHECK constraints.
- **Money** — `NUMERIC`/`Prisma.Decimal`, never JS floats.
- **Time** — UTC storage (`timestamptz`), server clock is the authority.
- **Security** — bcrypt, secrets in env only, no stack traces/DB errors leaked, validation on every input.
- **Consistency** — one response envelope for success and error.
- **Testability** — real PostgreSQL in integration tests; app built by a factory so Supertest can use it without opening a port.
- **Process** — visible RED → GREEN → REFACTOR in Git history; honest AI attribution.

---

## 3. Ambiguities, decisions and risks

The spec leaves these open. Each gets one explicit decision so tests can assert it.

| # | Ambiguity | Decision |
|---|---|---|
| D-1 | What does "upcoming" mean? | `eventDate > now()` (server time, UTC). An event has no end time, so "started" = `eventDate <= now()`. |
| D-2 | `GET /api/events` vs `/api/events/search` | Both return **upcoming events only**, paginated. They share one service method; `/search` simply accepts filter params. |
| D-3 | Search semantics | `name` and `venue` are **case-insensitive substring** matches (`ILIKE %x%`). All filters combine with **AND**. |
| D-4 | Category: free text or fixed? | **Prisma enum** `EventCategory` (`MUSIC, SPORTS, CONFERENCE, THEATRE, COMEDY, WORKSHOP, FESTIVAL, OTHER`). DB-level validation and stable UI filter chips. |
| D-5 | Event code format | 3–20 chars, `A-Z 0-9 -`, normalised to **uppercase** before save so `jazz-01` and `JAZZ-01` collide. Uniqueness enforced by a DB unique index; violation → **409**. |
| D-6 | Delete with bookings | **Reject with 409** if the event has *any* booking rows (confirmed or cancelled). Enforced by `onDelete: Restrict` on the FK, so the DB guarantees it even if the service check were bypassed. Rationale: bookings are financial history; deleting them silently is unsafe. Documented alternative (future): soft delete / `status = CANCELLED` on events. |
| D-7 | Can `PUT` change capacity? | **No.** `PUT` updates descriptive fields, date and price only. Capacity changes go through `POST /add-seats`, which increments `totalSeats` **and** `availableSeats` together. This keeps the invariant `0 ≤ availableSeats ≤ totalSeats` trivially true. Reducing capacity is out of scope (listed as a limitation). |
| D-8 | Price change after bookings | Allowed. Existing bookings are unaffected because they snapshot `ticketPriceAtBooking`. |
| D-9 | Event date on create/update | Must be in the future on create, and if `eventDate` is sent in an update it must also be in the future. |
| D-10 | Ticket limits per booking | Integer `1..10`. An upper bound is needed anyway (Int overflow, abuse); 10 is a common real-world cap. Easy to change in one validator constant. |
| D-11 | Who may book? | Any authenticated user (USER or ADMIN). Multiple bookings by the same user for the same event are allowed. |
| D-12 | Cancelling someone else's booking | **403 Forbidden.** (404 would hide existence; IDs are random UUIDs so enumeration isn't a realistic risk and 403 is clearer to the user.) |
| D-13 | Status codes | `400` schema validation failure (with field `errors[]`). `401` missing/invalid/expired token. `403` wrong role / not owner. `404` not found. `409` **state conflicts**: duplicate email, duplicate event code, insufficient seats, event already started, booking already cancelled, delete with bookings. `422` is not used — one validation code is easier to explain and test. |
| D-14 | Password policy | 8–72 chars (72 = bcrypt's input limit), at least one letter and one digit. Email trimmed + lowercased. |
| D-15 | Token storage on frontend | JWT (1h expiry) sent as `Authorization: Bearer`, stored in `localStorage`. Trade-off: simple and CSRF-immune, but readable by injected scripts (XSS). Mitigations: React escapes output, no `dangerouslySetInnerHTML`, short expiry. The stronger alternative (httpOnly + SameSite cookie, which then needs CSRF protection) is documented as a future improvement. No refresh tokens. |
| D-16 | Duplicate submissions | Frontend disables submit while pending. Backend treats every POST as a new booking (a user may legitimately book twice). Idempotency keys → future improvement. |
| D-17 | Money in JSON | Serialised as **strings** (`"49.99"`), never JS numbers, so no float rounding anywhere. Frontend formats with `Intl.NumberFormat`. Display currency: **INR** (configurable constant). |
| D-18 | IDs | UUID v4. Non-guessable, safe to expose in URLs. |
| D-19 | Extra endpoints not in the spec | `GET /api/events/:id` (needed by the details page) and `GET /api/auth/me` (restore session on reload). |
| D-20 | Admin table includes past events? | No — admin dashboard lists upcoming events via the same endpoint. Past-event management is a known limitation. |

### 3.1 Engineering risks

| Risk | Mitigation |
|---|---|
| Overselling under concurrent bookings | Atomic conditional `UPDATE` + DB `CHECK` (see §6). Covered by a concurrency integration test. |
| Seats restored twice on concurrent cancels | Conditional status transition `CONFIRMED → CANCELLED` in the same transaction as the seat increment (see §6). |
| Float errors in totals | `Decimal(10,2)` columns, `Prisma.Decimal` arithmetic, string serialisation. |
| Timezone bugs | `timestamptz`, ISO-8601 with `Z` in API, compare against server `now()`; frontend formats in the viewer's locale. |
| Flaky integration tests | Dedicated test DB, tables truncated before each test, test files run serially. |
| Leaking internals | Central error middleware maps known errors; unknown errors → generic 500 message, details only logged. |
| Windows-specific setup issues | All DB via Docker Compose; npm scripts avoid shell-specific syntax (use `cross-env` only if needed). |

---

## 4. Architecture

### 4.1 Big picture

```
┌──────────────┐   HTTPS/JSON   ┌───────────────────────────────────────────┐    SQL    ┌────────────┐
│ React SPA    │ ─────────────► │ Express API                               │ ────────► │ PostgreSQL │
│ (Vite, TS)   │  Bearer JWT    │ routes → middleware → controller →        │  Prisma   │            │
│ Axios client │ ◄───────────── │ service → repository                      │ ◄──────── │            │
└──────────────┘   {success,…}  └───────────────────────────────────────────┘           └────────────┘
```

### 4.2 Backend layers (what each one is allowed to do)

| Layer | Responsibility | Must NOT |
|---|---|---|
| `routes/` | Map URL + method to middleware chain and controller. | Contain logic. |
| `middleware/` | `authenticate` (verify JWT), `authorize('ADMIN')`, `validate(schema)`, `errorHandler`, `notFound`. | Touch the DB (except none). |
| `validators/` | Zod schemas for body/params/query. Single source of input rules. | — |
| `controllers/` | Read validated input, call one service method, send envelope. Thin. | Contain business rules. |
| `services/` | Business rules (can this be booked? cancelled?), orchestrate transactions, throw typed `AppError`s. | Know about HTTP `req`/`res`. |
| `repositories/` | Prisma queries, including the atomic conditional updates and search query building. | Decide HTTP status codes. |
| `utils/` | `AppError` classes, `apiResponse`, pagination meta, money helpers, JWT helpers. | — |
| `config/` | Env parsing (Zod-validated, fail fast at boot), Prisma client singleton. | — |

Why repositories: they give the concurrency-critical SQL one obvious home and keep services readable. They are thin — no generic "BaseRepository" abstraction.

`app.ts` exports `createApp()` (no `listen`) so Supertest can drive it; `server.ts` only calls `listen`. **Express 5** is used because it forwards rejected async handlers to the error middleware natively (no `asyncHandler` wrapper needed).

### 4.3 Request lifecycle example: `POST /api/events/:id/book`

1. `authenticate` → verifies JWT, attaches `req.user = { id, role }` (401 otherwise).
2. `validate({ params: idParam, body: bookTicketsSchema })` → 400 with field errors on bad input.
3. `bookingController.create` → `bookingService.bookTickets(userId, eventId, tickets)`.
4. Service opens a transaction, calls `eventRepository.reserveSeats(...)` (atomic), then `bookingRepository.create(...)`.
5. Controller returns `201 { success: true, message: "Booking confirmed", data: booking }`.
6. Any thrown `AppError` / Prisma error → `errorHandler` → consistent error envelope.

### 4.4 Frontend architecture

- `api/` — one Axios instance (`baseURL` from `VITE_API_URL`), request interceptor adds the Bearer token, response interceptor normalises errors into `ApiError { status, message, errors }` and clears the session on 401. One module per resource (`authApi`, `eventsApi`, `bookingsApi`).
- `contexts/AuthContext` — user, token, `login`, `register`, `logout`; restores session via `GET /auth/me`.
- `routes/` — `ProtectedRoute` (requires login) and `AdminRoute` (requires ADMIN).
- `pages/` — Discover, EventDetails, Login, Register, MyBookings, AdminDashboard, NotFound.
- `components/` — `ui/` primitives (Button, Input, Badge, Modal, Toast, Spinner, EmptyState) and feature components (EventCard, EventFilters, TicketSelector, BookingCard, EventForm, EventTable, ConfirmDialog).
- `hooks/` — `useEvents(filters)`, `useMyBookings()`, `useToast()`. No React Query — plain hooks are enough and easier to explain.
- Forms: React Hook Form + Zod resolver; frontend schemas mirror backend rules for UX only — the backend remains authoritative.

---

## 5. Database design (Prisma)

```prisma
enum Role          { USER ADMIN }
enum BookingStatus { CONFIRMED CANCELLED }
enum EventCategory { MUSIC SPORTS CONFERENCE THEATRE COMEDY WORKSHOP FESTIVAL OTHER }

model User {
  id           String    @id @default(uuid()) @db.Uuid
  name         String    @db.VarChar(100)
  email        String    @unique @db.VarChar(255)
  passwordHash String
  role         Role      @default(USER)
  createdAt    DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime  @updatedAt      @db.Timestamptz(3)
  bookings     Booking[]
  @@map("users")
}

model Event {
  id             String        @id @default(uuid()) @db.Uuid
  eventCode      String        @unique @db.VarChar(20)
  name           String        @db.VarChar(150)
  venue          String        @db.VarChar(150)
  category       EventCategory
  description    String        @db.Text
  eventDate      DateTime      @db.Timestamptz(3)
  ticketPrice    Decimal       @db.Decimal(10, 2)
  totalSeats     Int
  availableSeats Int
  createdAt      DateTime      @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime      @updatedAt      @db.Timestamptz(3)
  bookings       Booking[]
  @@index([eventDate])
  @@index([category, eventDate])
  @@index([ticketPrice])
  @@map("events")
}

model Booking {
  id                   String        @id @default(uuid()) @db.Uuid
  userId               String        @db.Uuid
  eventId              String        @db.Uuid
  tickets              Int
  ticketPriceAtBooking Decimal       @db.Decimal(10, 2)
  totalPrice           Decimal       @db.Decimal(12, 2)
  status               BookingStatus @default(CONFIRMED)
  bookedAt             DateTime      @default(now()) @db.Timestamptz(3)
  cancelledAt          DateTime?     @db.Timestamptz(3)
  updatedAt            DateTime      @updatedAt      @db.Timestamptz(3)
  user                 User          @relation(fields: [userId],  references: [id], onDelete: Restrict)
  event                Event         @relation(fields: [eventId], references: [id], onDelete: Restrict)
  @@index([userId, bookedAt(sort: Desc)])
  @@index([eventId, status])
  @@map("bookings")
}
```

**CHECK constraints** (Prisma's schema language can't express these, so they are added by hand-editing the generated migration SQL — a normal, documented Prisma workflow):

```sql
ALTER TABLE events   ADD CONSTRAINT events_total_seats_positive   CHECK ("totalSeats" > 0);
ALTER TABLE events   ADD CONSTRAINT events_available_seats_range  CHECK ("availableSeats" >= 0 AND "availableSeats" <= "totalSeats");
ALTER TABLE events   ADD CONSTRAINT events_ticket_price_nonneg    CHECK ("ticketPrice" >= 0);
ALTER TABLE bookings ADD CONSTRAINT bookings_tickets_positive     CHECK ("tickets" > 0);
ALTER TABLE bookings ADD CONSTRAINT bookings_total_matches        CHECK ("totalPrice" = "tickets" * "ticketPriceAtBooking");
```

### 5.1 Design decisions explained

| Decision | Why |
|---|---|
| UUID primary keys | Non-guessable IDs in URLs; no information leak about record counts. |
| `email @unique`, `eventCode @unique` | Business uniqueness enforced by the DB, so even a race between two requests can't create duplicates; the losing request gets Prisma error `P2002` → mapped to 409. |
| `Timestamptz(3)` | Stores an absolute instant (UTC internally); millisecond precision matches JS `Date`. |
| `Decimal(10,2)` / `Decimal(12,2)` | Exact money. `totalPrice` gets more digits because it is `price × up to 10 tickets`. |
| Enums for role/status/category | Invalid values are impossible at the DB level, not just in Zod. |
| `onDelete: Restrict` on both booking FKs | Deleting an event or user with bookings fails at the DB → implements D-6 robustly. |
| `availableSeats` stored (denormalised) | Could be derived from `SUM(tickets)`, but a stored counter lets one atomic `UPDATE … WHERE availableSeats >= n` both check and reserve. The CHECK constraint guards its range. |
| `ticketPriceAtBooking` snapshot | Admin price changes never rewrite history (D-8). |
| `cancelledAt` | Cheap audit info; useful in the UI ("Cancelled on …"). |
| Indexes | `eventDate` (upcoming filter + default sort), `(category, eventDate)` (category filter), `ticketPrice` (price filter/sort), `(userId, bookedAt DESC)` ("my bookings" page), `(eventId, status)` (delete check, per-event stats). `ILIKE '%x%'` can't use a B-tree; a `pg_trgm` GIN index is a future improvement once data is large. |
| Table names mapped to snake_case plural | Conventional SQL naming without changing TypeScript names. |

---

## 6. Concurrency strategy

### 6.1 Booking — atomic conditional update

The naive version (read seats → check in JS → write seats) lets two requests both read `availableSeats = 1` and both succeed. Instead the **check and the decrement happen in one SQL statement**:

```ts
await prisma.$transaction(async (tx) => {
  const now = new Date();
  // 1. Check + reserve in ONE statement. Row is locked until commit.
  const { count } = await tx.event.updateMany({
    where: { id: eventId, availableSeats: { gte: tickets }, eventDate: { gt: now } },
    data:  { availableSeats: { decrement: tickets } },
  });
  if (count === 0) {
    // Nothing changed — find out why, for a precise error. Transaction rolls back on throw.
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event)                    throw new NotFoundError('Event not found');
    if (event.eventDate <= now)    throw new ConflictError('Event has already started');
    throw new ConflictError(`Only ${event.availableSeats} seat(s) available`);
  }
  // 2. We hold the row lock, so this price is the price we reserved at.
  const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
  const totalPrice = event.ticketPrice.mul(tickets);          // Prisma.Decimal, exact
  return tx.booking.create({ data: { userId, eventId, tickets,
           ticketPriceAtBooking: event.ticketPrice, totalPrice } });
});
```

**Why this is safe at PostgreSQL's default `READ COMMITTED` isolation:** when two transactions `UPDATE` the same row, the second one *blocks* until the first commits, then **re-evaluates its `WHERE` clause against the new row version**. So if request A takes the last seat, request B's `availableSeats >= 1` is re-checked, fails, and B updates 0 rows. No `SERIALIZABLE` retries and no explicit `SELECT … FOR UPDATE` needed. The `CHECK (availableSeats >= 0)` constraint is a second line of defence — even a buggy code path can't drive seats negative.

If the booking insert fails after the decrement, the transaction rolls back and the seats come back automatically → "seats decrease only when booking succeeds".

### 6.2 Cancellation — conditional state transition

```ts
await prisma.$transaction(async (tx) => {
  const booking = await tx.booking.findUnique({ where: { id }, include: { event: true } });
  if (!booking)                              throw new NotFoundError('Booking not found');
  if (booking.userId !== userId)             throw new ForbiddenError('You can only cancel your own bookings');
  if (booking.event.eventDate <= new Date()) throw new ConflictError('Event has already started');

  // Only ONE concurrent request can flip CONFIRMED → CANCELLED.
  const { count } = await tx.booking.updateMany({
    where: { id, status: 'CONFIRMED' },
    data:  { status: 'CANCELLED', cancelledAt: new Date() },
  });
  if (count === 0) throw new ConflictError('Booking is already cancelled');

  await tx.event.update({ where: { id: booking.eventId },
                          data: { availableSeats: { increment: booking.tickets } } });
});
```

Two parallel cancels: both may pass the early checks, but the `UPDATE … WHERE status = 'CONFIRMED'` serialises on the row lock; the second re-evaluates, sees `CANCELLED`, updates 0 rows and throws 409. Seat restoration lives in the same transaction, so it happens **exactly once**.

### 6.3 How we prove it (integration tests)

- Event with 5 seats, fire **20 parallel** 1-ticket requests (`Promise.all` with Supertest) → exactly 5 × `201`, 15 × `409`, `availableSeats = 0`, 5 booking rows.
- One booking for 3 tickets, fire **5 parallel** cancels → exactly 1 × `200`, 4 × `409`, seats restored by exactly 3.
- Prisma pool size in tests ≥ 10 (`connection_limit` in the test `DATABASE_URL`) so requests really run concurrently.

---

## 7. API contract

Base path `/api`. Docs served at `/api/docs` (Swagger UI from a hand-written `openapi.yaml`, plus a test that the spec loads).

### 7.1 Envelope

```json
{ "success": true,  "message": "Booking confirmed", "data": { } }
{ "success": true,  "message": "Events retrieved",  "data": [ ], "meta": { "page": 1, "limit": 10, "totalItems": 42, "totalPages": 5, "hasNextPage": true, "hasPrevPage": false } }
{ "success": false, "message": "Validation failed", "errors": [ { "field": "tickets", "message": "Must be a whole number" } ] }
```

### 7.2 Endpoints

| Method | Path | Auth | Success | Errors |
|---|---|---|---|---|
| POST | `/auth/register` | — | 201 `{ user, token }` | 400, 409 email taken |
| POST | `/auth/login` | — | 200 `{ user, token }` | 400, 401 invalid credentials (same message for unknown email and wrong password) |
| GET | `/auth/me` | user | 200 `{ user }` | 401 |
| GET | `/events` | — | 200 list + meta | 400 bad query |
| GET | `/events/search` | — | 200 list + meta | 400 |
| GET | `/events/:id` | — | 200 event | 400 bad UUID, 404 |
| POST | `/events` | admin | 201 event | 400, 401, 403, 409 code |
| PUT | `/events/:id` | admin | 200 event | 400, 401, 403, 404, 409 code |
| DELETE | `/events/:id` | admin | 200 | 401, 403, 404, 409 has bookings |
| POST | `/events/:id/add-seats` | admin | 200 event | 400, 401, 403, 404 |
| POST | `/events/:id/book` | user | 201 booking | 400, 401, 404, 409 seats/started |
| GET | `/bookings/me` | user | 200 bookings (with event) | 401 |
| POST | `/bookings/:id/cancel` | user | 200 booking | 400, 401, 403, 404, 409 cancelled/started |

`user` = any authenticated role. Route order note: `/events/search` is registered **before** `/events/:id`.

### 7.3 Query parameters (list + search)

| Param | Type | Default | Rule |
|---|---|---|---|
| `page` | int | 1 | ≥ 1 |
| `limit` | int | 10 | 1–50 |
| `sortBy` | enum | `eventDate` | `eventDate \| ticketPrice \| name \| createdAt` |
| `sortOrder` | enum | `asc` | `asc \| desc` |
| `name`, `venue` | string | — | 1–100 chars, case-insensitive contains |
| `category` | enum | — | one of `EventCategory` |
| `startDate`, `endDate` | ISO datetime | — | `startDate ≤ endDate` |
| `minPrice`, `maxPrice` | decimal string | — | ≥ 0, `minPrice ≤ maxPrice` |

### 7.4 Request bodies

- **Register** `{ name, email, password }`. Schemas use Zod `.strict()`, so unknown keys are **rejected**: a smuggled `"role":"ADMIN"` returns 400 (tested).
- **Create event** `{ eventCode, name, venue, category, description, eventDate, ticketPrice, totalSeats }` → `availableSeats = totalSeats`.
- **Update event** — any subset of `{ eventCode, name, venue, category, description, eventDate, ticketPrice }`, at least one field.
- **Add seats** `{ seats }` — integer 1–10 000.
- **Book** `{ tickets }` — integer 1–10. Zod uses `z.number().int()` so `"2"`, `1.5`, `0`, `-1` are all 400.

---

## 8. Testing strategy

| Level | Tool | Scope |
|---|---|---|
| Backend unit | Vitest | Zod schemas, money helpers, pagination meta, JWT helpers, error-to-response mapping. Fast, no DB. |
| Backend integration | Vitest + Supertest + real PostgreSQL | Every endpoint and business rule, including transactions and concurrency. **No Prisma mocks.** |
| Frontend | Vitest + React Testing Library + jsdom + user-event | Forms, auth state, route guards, listing, filters, booking UI rules, cancel dialog, admin controls, error toasts. API modules mocked with `vi.mock`. |

One test runner (Vitest) across the whole repo — same API, native TypeScript/ESM, no Babel/ts-jest config.

**Test database:** a second Postgres container (`db-test`, port 5433, data on `tmpfs` so it's fast and disposable). Vitest `globalSetup` runs `prisma migrate reset --force --skip-seed` against it once; a `beforeEach` truncates all tables (`TRUNCATE … RESTART IDENTITY CASCADE`). Integration files run serially (`fileParallelism: false`) because they share one DB. Testcontainers was considered; the Compose service is simpler on Windows and equally isolated.

**Expired token test:** sign a token with the real secret and `expiresIn: -10` (already expired) → expect 401 `Token expired`.

**Test report:** `vitest run --reporter=default --reporter=junit` + coverage (`@vitest/coverage-v8`), copied into `docs/TEST_REPORT.md` from real output only.

---

## 9. TDD implementation roadmap

Each row is one RED → GREEN → REFACTOR loop. RED is committed separately (`test:`) so the history proves tests came first, then `feat:` makes them pass. ✅ = verified before moving on.

### Phase 1 — Backend foundation
1. Scaffold `backend/` (TS, Express 5, ESLint, Prettier, Vitest), Docker Compose with `db` + `db-test`.
2. RED: `GET /api/health` returns 200 envelope; unknown route → 404 envelope. GREEN: `createApp`, `notFound`, `errorHandler`, `apiResponse`.
3. Prisma schema + first migration + CHECK constraints. Test: inserting `availableSeats = -1` via raw SQL fails (proves DB constraint).
4. Env config validated by Zod (unit test: missing `JWT_SECRET` throws).

### Phase 2 — Authentication
5. RED: register success (201, no `passwordHash`, role USER, password hashed), duplicate email 409, invalid email 400, weak password 400, `role: ADMIN` smuggling 400. GREEN.
6. RED: login success (token returned), wrong password 401, unknown email 401 (same message). GREEN.
7. RED: `GET /auth/me` — missing token 401, malformed token 401, expired token 401, valid → user. GREEN: `authenticate`.
8. RED: admin-only probe route — USER 403, ADMIN 200. GREEN: `authorize`. Seed script creates the admin.

### Phase 3 — Events
9. RED: create as admin 201 (`availableSeats = totalSeats`, price as string, code uppercased), USER 403, no token 401, duplicate code 409, invalid body 400, past date 400. GREEN.
10. RED: `GET /events` returns upcoming only, excludes past, default sort by date, pagination meta correct (e.g. 12 events, `limit=5`, `page=3` → 2 items, `totalPages=3`), sorting by price desc. GREEN.
11. RED: `GET /events/:id` 200 / 404 / 400 bad UUID. GREEN.
12. RED: search by name, by venue, category, date range, price range, combined filters, invalid ranges 400. GREEN.
13. RED: update — success, validates fields, duplicate code 409, 404, USER 403, can't send `totalSeats`. GREEN.
14. RED: delete — success 200 then 404; with bookings 409 and event still present. GREEN.
15. RED: add seats — both counters increase; `0`, `-5`, `2.5`, `"3"` → 400 and seats unchanged. GREEN.

### Phase 4 — Booking engine
16. RED: book success (201, seats decrease, `totalPrice = price × n` exact for e.g. `19.99 × 3 = "59.97"`, `ticketPriceAtBooking` stored and unchanged after admin price update). GREEN: atomic reserve.
17. RED: `0`, `-1`, `1.5`, `"2"`, missing, `11` → 400 and seats unchanged; over capacity 409 unchanged; past event 409; unknown event 404; no token 401. GREEN.
18. RED: `GET /bookings/me` returns only own bookings, newest first, with event info. GREEN.
19. RED: cancel success (status CANCELLED, seats restored), other user 403, double cancel 409, after event start 409, 404. GREEN.
20. RED: concurrent booking (20 → 5) and concurrent cancel (5 → 1). Expected to pass already if 16/19 are right — if so, this is honestly recorded as a *verification* test, not faked as RED.

### Phase 5 — Backend verification
21. Full suite + coverage, lint, `tsc --noEmit`, Swagger spec + `/api/docs` test, manual smoke with seed data.

### Phases 6–8 — Frontend (tests first per component)
22. Scaffold Vite React TS, Tailwind, Router, Axios client + interceptors (RED: interceptor attaches token, maps error envelope, clears session on 401).
23. RED → GREEN: Login + Register forms (validation messages, password toggle, loading/disabled state, server error shown).
24. RED → GREEN: `AuthContext`, `ProtectedRoute`, `AdminRoute`.
25. RED → GREEN: Discover page — renders fetched events, empty state, error state; filters call API with right params.
26. RED → GREEN: Event details — quantity selector bounds, sold-out disables button, started event disables button, success updates seats + toast, API error toast.
27. RED → GREEN: My Bookings — list, empty state, cancel requires confirmation, cancel hidden for cancelled/started.
28. RED → GREEN: Admin dashboard — hidden from USER, create/edit form validation, delete confirmation, add seats.

### Phases 9–10 — Integration, polish, submission
29. End-to-end manual journeys against real backend, responsive + keyboard checks, screenshots.
30. README, `TEST_REPORT.md`, `prompts/` exports, clean-clone verification.

---

## 10. Git commit strategy

- Conventional Commits: `chore:`, `test:`, `feat:`, `refactor:`, `fix:`, `docs:`.
- Small commits; RED tests committed before the implementation that makes them green. A RED commit's message says it is failing on purpose, e.g. `test: add registration tests (red)`.
- Never rewrite/squash history to make it look different.
- **AI attribution — honest version.** The template in the brief names ChatGPT; the tool actually used here is **Claude Code (Claude Opus 5.5)**, so the trailer must name Claude. If you also use ChatGPT for some commit, add that trailer too.

```
feat: implement user registration

Registration service, Zod validation and Prisma integration.


Co-authored-by: Claude Opus 5.5 <noreply@anthropic.com>
```

- Work on `main` directly for this solo kata *or* feature branches merged with `--no-ff`; either is fine, pick one and stay consistent (recommended: `main` + small commits — simplest history for the reviewer).

---

## 11. Folder structure

```
TDD Kata/
├── .editorconfig
├── .gitignore
├── .prettierrc
├── docker-compose.yml            # db (5432) + db-test (5433, tmpfs)
├── README.md
├── docs/
│   ├── BLUEPRINT.md              # this file
│   ├── TEST_REPORT.md            # generated from real runs (later)
│   └── screenshots/
├── prompts/                      # raw AI conversation exports
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   ├── vitest.config.ts
│   ├── openapi.yaml
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/        env.ts, prisma.ts
│   │   ├── controllers/   auth / event / booking controllers
│   │   ├── services/      auth / event / booking services
│   │   ├── repositories/  user / event / booking repositories
│   │   ├── middleware/    authenticate, authorize, validate, errorHandler, notFound
│   │   ├── routes/        index, auth, event, booking routes
│   │   ├── validators/    auth, event, booking, common schemas
│   │   ├── utils/         AppError, apiResponse, pagination, money, jwt, password
│   │   ├── types/         express.d.ts (req.user), shared DTOs
│   │   ├── app.ts         createApp()
│   │   └── server.ts      listen()
│   └── tests/
│       ├── setup/         globalSetup.ts, db.ts (truncate), factories.ts (users, events, tokens)
│       ├── unit/
│       └── integration/   auth, events, events.search, bookings, bookings.concurrency
└── frontend/
    ├── .env.example
    ├── package.json, vite.config.ts, tsconfig*.json, eslint.config.js
    ├── index.html
    └── src/
        ├── api/        client.ts, auth.ts, events.ts, bookings.ts
        ├── assets/
        ├── components/ ui/, events/, bookings/, admin/
        ├── contexts/   AuthContext.tsx, ToastContext.tsx
        ├── hooks/
        ├── layouts/    MainLayout.tsx, AuthLayout.tsx
        ├── pages/
        ├── routes/     AppRoutes.tsx, ProtectedRoute.tsx, AdminRoute.tsx
        ├── types/
        ├── utils/      formatDate.ts, formatMoney.ts
        ├── test/       setup.ts, renderWithProviders.tsx
        ├── App.tsx
        └── main.tsx
```

---

## 12. Visual direction (frontend, summary)

Warm off-white background (`#FAF8F5`), charcoal text (`#1C1B1F`), one accent — electric indigo (`#4F46E5`), white cards with `1px` neutral borders and `rounded-2xl`, a serif display face for headings (editorial feel) + a clean sans for UI, generous spacing, subtle hover lift on cards. Category chips, date "ticket stub" block on cards, seat-availability bar. No gradients-everywhere, no glassmorphism.
