# HIMS — Hospital Information Management System (MVP)

A role-aware full-stack web app covering the patient journey: **registration → appointment → consultation → IPD admission → bed allocation → billing → discharge**. Demo data only; not for clinical use.

## Live demo
- **App + API:** https://hospital-management-murex-chi.vercel.app (API under `/api/*`)
- **Source:** https://github.com/Pranav2317/Hospital-management
- Log in with the demo credentials below. Demo data only.

## Stack
- **Next.js 16** (App Router, TypeScript) — UI and API routes in one deployable
- **PostgreSQL + Prisma 6** — schema, SQL migrations (incl. partial unique indexes), seed
- **Auth**: bcrypt password hashes, JWT (`jose`) in an httpOnly cookie, `proxy.ts` page guard + per-API role checks
- **Validation**: zod on every API input; HTML5 + inline messages on the client
- **UI**: Tailwind CSS, responsive sidebar layout, status badges, toasts, confirm dialogs, empty/loading states

## Local setup
```bash
npm install
cp .env.example .env          # set DATABASE_URL and JWT_SECRET
npm run db:local              # optional: embedded Postgres on :15432 (no Docker); keep it running in its own terminal
#   then use DATABASE_URL="postgresql://hims:hims@localhost:15432/hims"
npm run db:migrate            # apply migrations
npm run db:seed               # demo users, doctors, wards/beds, rates, patients
npm run dev                   # http://localhost:3000
```
Any PostgreSQL works (Neon, Supabase, Docker `postgres:16`, local install).

### Environment variables
| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Random string, 32+ chars, used to sign session cookies |
| `SEED_PASSWORD` | Optional; overrides the demo password during seeding |

## Demo credentials (password `Demo@1234`)
| Role | Email | Can |
|---|---|---|
| Admin | admin@hims.demo | everything, manage doctors, **discharge override** |
| Reception | reception@hims.demo | patients, appointments, admissions, payments |
| Doctor | doctor@hims.demo (also doctor2/doctor3) | own appointments, consultations, admit/discharge |
| Nurse | nurse@hims.demo | beds, admissions, add charges |
| Billing | billing@hims.demo | bills, discounts/tax, payments |

## Deployment (Vercel + Neon)
1. Create a Neon (or any Postgres) database; copy its connection string.
2. Push the repo to GitHub and import it in Vercel.
3. Set `DATABASE_URL` and `JWT_SECRET` in Vercel project settings.
4. From your machine, run once against the hosted DB: `DATABASE_URL=… npx prisma migrate deploy && DATABASE_URL=… npm run db:seed`.
5. Deploy. UI and API share one URL (`/api/*`).

## Business rules enforced on the server
- **UHID** unique, generated from an atomic counter (`UHID-2026-000123`).
- **Double booking** blocked by a partial unique index on (doctor, time) for non-cancelled appointments → HTTP 409. Slots must align with the doctor's slot length.
- **Bed allocation** is an atomic `UPDATE … WHERE status='AVAILABLE'` inside a transaction, plus a unique index (one ADMITTED admission per bed and per patient). Concurrent attempts: exactly one wins.
- **Billing** totals are computed on the server: `subtotal − discount + tax = total`, `balance = total − payments`, status Unpaid/Partially paid/Paid. Overpayment rejected. Room charge = ward day-rate × days stayed.
- **Discharge** is blocked (409) while balance > 0. Only an **Admin** can override with a written reason; it is stored in `AuditLog` and on the discharge record. Success sets the admission to Discharged and the bed to Available.
- **Role checks** live in every API handler (`route([...roles], handler)`); doctors only see their own appointments/consultations.

## Tests
`npm run test:e2e` (with the app running) executes the assignment's 8-step scenario plus negative checks: 401/403, duplicate slot, occupied bed, concurrent claim, totals, partial/over-payment, discharge block, Admin override, bed release.

## API
See [docs/API.md](docs/API.md).

## Assumptions and known limitations
- OPD bills are not auto-created; bills are created per admission (room charge added automatically). Consultation fees can be added from the rate card.
- No user-management UI beyond adding doctors (other users come from the seed). No password reset.
- Lab/pharmacy are bill-line types only (no separate modules). Availability is descriptive text; slot length is enforced.
- Bed freed on discharge goes straight to Available (nurses can mark Cleaning/Maintenance).
- No rate limiting on login; no pagination beyond a 100–200 row cap.
- Deployment and walkthrough recording are done by the submitter.

## AI disclosure
This project was generated with the assistance of Claude (Anthropic) under human direction.
