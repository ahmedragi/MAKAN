# SmartStay

A full-stack short-term rental platform for Egyptian coastal destinations (Sahel, Gouna, Ain Sokhna). Built with the PERN stack — PostgreSQL, Express, React, Node — and integrated with Paymob for local Egyptian payment methods (Meeza, Fawry, cards, wallets).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router v6, Vite |
| Backend | Express 4, Node.js |
| ORM | Prisma 5 |
| Database | PostgreSQL (GiST `EXCLUDE` constraint for double-booking prevention) |
| Auth | JWT (HS256) |
| Payments | Paymob Payment Intentions API |
| Images | Cloudinary |
| Tests | Jest + Supertest |

---

## Project Structure

```
smartstay/
├── client/                   # React + Vite frontend
│   └── src/
│       ├── components/       # Navbar, AvailabilityCalendar, HostListingForm
│       ├── context/          # AuthContext (JWT + user state)
│       ├── lib/              # Axios instance (auto JWT header)
│       └── pages/
│           ├── HomePage, SearchPage, PropertyDetailPage
│           ├── LoginPage, SignupPage
│           ├── BookingPage, BookingConfirmationPage, PaymentReturnPage
│           ├── GuestDashboardPage
│           ├── HostDashboardPage (tabbed: Listings + Bookings)
│           ├── NewListingPage, EditListingPage
└── server/                   # Express API
    ├── __tests__/            # Jest + Supertest integration tests
    ├── prisma/
    │   ├── schema.prisma
    │   ├── seed.js
    │   └── migrations/
    │       └── no_double_booking.sql   # GiST EXCLUDE constraint
    └── src/
        ├── controllers/      # auth, property, booking, payment
        ├── lib/              # prisma, cloudinary, paymob.service
        ├── middleware/       # auth, errorHandler (Prisma codes mapped)
        └── routes/           # auth, user, property, booking, payment
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL running locally

### Server setup

```bash
cd server
cp .env.example .env
# Edit .env — set DATABASE_URL, JWT_SECRET, Cloudinary, Paymob credentials
npm install
npx prisma migrate dev --name init
& "D:\postgresql\bin\psql.exe" -U postgres -d SmartStayDB -f prisma/migrations/no_double_booking.sql
npx prisma db seed
npm run dev        # → http://localhost:4000
```

### Client setup

```bash
cd client
npm install
npm run dev        # → http://localhost:3000
```

The client proxies `/api/*` to `:4000` via Vite config — no CORS setup needed in dev.

### Running tests

```bash
cd server
npm test           # Jest + Supertest, 37 tests
```

### Demo accounts (after seed)

| Role | Email | Password |
|---|---|---|
| Host | host@smartstay.dev | password123 |
| Guest | guest@smartstay.dev | password123 |

---

## API Reference

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | — | Register `{ name, email, password, role? }` |
| POST | `/api/auth/login` | — | Login `{ email, password }` → JWT |
| GET | `/api/auth/me` | ✅ | Current user |

### Properties

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/properties` | — | Search `?location=&checkIn=&checkOut=` |
| GET | `/api/properties/:id` | — | Listing detail + booked dates |
| GET | `/api/properties/host/mine` | HOST | Host's own listings |
| POST | `/api/properties` | HOST | Create listing |
| POST | `/api/properties/upload` | HOST | Upload photo → Cloudinary URL |
| PATCH | `/api/properties/:id` | HOST | Update listing |
| DELETE | `/api/properties/:id` | HOST | Soft-delete (sets `isActive=false`) |

### Bookings

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/bookings` | GUEST | Create booking |
| GET | `/api/bookings/:id` | GUEST or HOST | Booking detail |
| PATCH | `/api/bookings/:id/status` | GUEST/HOST | Cancel an unpaid booking (`{ status: 'EXPIRED' }`) |
| GET | `/api/bookings/host/mine` | HOST | All bookings across host's properties |
| GET | `/api/users/me/bookings` | GUEST | Guest's own bookings |

### Payments

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/payments/initiate` | GUEST | Create Paymob intention → redirect URL |
| GET | `/api/payments/by-order/:orderId` | GUEST | Lookup own booking by Paymob order ID |
| POST | `/api/webhooks/paymob` | — (HMAC) | Paymob webhook (HMAC verified, idempotent) |

---

## Key Architecture Decisions

### No-double-booking at DB level
The `bookings` table has a `stay_range daterange GENERATED ALWAYS` column and a PostgreSQL `EXCLUDE USING gist` constraint. No two `CONFIRMED` or `PAYMENT_PROCESSING` bookings for the same property may have overlapping date ranges — enforced at the database level, immune to race conditions.

See [`server/prisma/migrations/no_double_booking.sql`](server/prisma/migrations/no_double_booking.sql).

### Booking state machine
```
PENDING ⇄ PAYMENT_PROCESSING → CONFIRMED
      ↘          ↙
        EXPIRED (cancelled)
```
- Starting payment moves the booking to `PAYMENT_PROCESSING`, which holds the dates. The EXCLUDE constraint applies to `PAYMENT_PROCESSING` and `CONFIRMED`; `PENDING` bookings can coexist.
- An abandoned payment releases its hold after `PAYMENT_HOLD_MINUTES` (default 60), or `KIOSK_HOLD_MINUTES` (default 1440) once Paymob reports it as pending. The guest can retry or cancel at any time before paying.
- Only a signed Paymob webhook can confirm a booking. The status endpoint can only cancel.
- Money that can't be matched to a stay (paid after cancelling, dates already taken, wrong amount, paid twice) is logged as `PAYMENT NEEDS REVIEW`. Refund those from the Paymob dashboard.

### Paymob Payment Intentions
Uses the v3 Intentions API (`/v1/intention/`) with the secret key (`egy_sk_test_...`). Integration IDs are loaded from `PAYMOB_INTEGRATION_IDS` (comma-separated) so additional payment methods can be added without code changes.

### Webhook verification
The signature covers a fixed list of transaction fields, not the raw body (see `HMAC_FIELDS` in `paymob.service.js`). Repeated events are ignored, and a late "declined" never undoes a successful payment.

Paymob can't reach `localhost`. To test payments locally, expose port 4000 with a tunnel and set `BACKEND_URL` to its address.

---

## Build Checklist

### ✅ Phase 1 — Foundation
- [x] PERN boilerplate (Express API + React/Vite client)
- [x] Prisma ORM + PostgreSQL connection
- [x] Schema: users, properties, bookings, payments
- [x] JWT auth — signup, login, host/guest roles

### ✅ Phase 2 — Listings
- [x] Host: create/edit/delete property listing
- [x] Image upload (Cloudinary)
- [x] Guest: search by destination + dates
- [x] Listing detail + availability calendar

### ✅ Phase 3 — Booking & Availability
- [x] Booking creation (date validation, price calc)
- [x] No-double-booking via DB constraint
- [x] Booking state machine

### ✅ Phase 4 — Payments (Paymob)
- [x] Payment Intentions API integration
- [x] HMAC webhook (verified, idempotent)
- [x] Fawry pending payments handled

### ✅ Phase 5 — Dashboards
- [x] Host dashboard: listings + bookings tabs, revenue stats
- [x] Guest dashboard: booking list with status badges

### ✅ Phase 6 — Polish
- [x] Mobile-responsive navbar (hamburger menu)
- [x] Server-side input validation (email format, password length)
- [x] Prisma error middleware (P2002 → 409, P2025 → 404)
- [x] 37 integration tests (bookings, payment lifecycle, listings)

### Phase 7 — Deploy
- [ ] Provision a managed Postgres DB (Neon / Supabase / Railway)
      - After first deploy run: `psql $DATABASE_URL -f prisma/migrations/no_double_booking.sql`
- [ ] Deploy backend to Railway or Render
      - Set all env vars from `server/.env.example`
      - `railway.toml` / `render.yaml` are pre-configured in `server/`
      - `npx prisma migrate deploy` runs automatically on start
- [ ] Deploy frontend to Vercel
      - Root directory: `client`
      - Edit `client/vercel.json` → replace `your-backend-url` with your real backend URL
- [ ] Switch Paymob to live credentials (`PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_IDS`)
- [ ] Update Paymob dashboard webhook URL → `https://<backend-url>/api/webhooks/paymob`

---

## Resume Line *(fill in when shipped)*

> Built SmartStay, a full-stack rental booking platform (PERN) for short-term stays in Egyptian coastal destinations, featuring a Postgres-level double-booking prevention system and a webhook-driven payment state machine integrated with Paymob (Meeza, Fawry, card payments). Deployed live, used by N test users.
