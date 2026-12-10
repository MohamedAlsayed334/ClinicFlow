# ClinicFlow


## About

**طبّي (Tabby)** is an Arabic, RTL booking system for **one clinic** with a team of doctors. The clinic name, address, phone, and opening hours come from one server source and are served by `GET /api/clinic`. Patients search doctors by specialty, open a doctor profile (bio, services, languages), pick a 30-minute slot, book as guests or with an account, and see their appointments and medical history. They pay online through Stripe test-mode checkout or offline at the clinic. Front-desk employees can book for a patient (the appointment stores the employee name), check patients in, and record cash at the doctor's fixed fee. Doctors see their assigned patients, read patient history, and write visit notes and prescriptions. Admins manage doctors, accounts, schedules, fees, appointments, and refunds through a dashboard. There are no ratings or reviews.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React, TypeScript, Vite, Bootstrap 5 RTL, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB (local or Atlas) |
| Payments | Stripe hosted checkout in test mode (approved exception) |
| Font | Cairo (via @fontsource/cairo) |
| Testing | Vitest, Supertest, mongodb-memory-server, React Testing Library |
| Containerization | Docker, Docker Compose |

## Prerequisites

- **Node.js** 20 or newer
- **npm** (comes with Node.js)
- **Git**
- **MongoDB** — choose one:
  - **Local MongoDB**: Install [MongoDB Community Edition](https://www.mongodb.com/try/download/community) and ensure `mongod` is running on the default port (27017). The default connection string is `mongodb://127.0.0.1:27017/clinicflow`.
  - **MongoDB Atlas** (optional): Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com), set up a database user, allow your IP, and copy the connection string.
- **External image database host** (optional until image work): the approved host that stores doctor images, configured as `DOCTOR_IMAGE_BASE_URL`. When it is missing or unreachable, the client shows a local seeded SVG.
- **Docker Desktop** (optional, for containerized running)
- **Stripe test-mode keys** (needed from payment work onward). Live keys and live charges are never used.

## Environment Setup

### Server

1. Copy the example env file:
   ```bash
   cp server/.env.example server/.env
   ```
2. Fill in the values in `server/.env`:
   - `MONGODB_URI` — your MongoDB connection string (local: `mongodb://127.0.0.1:27017/clinicflow`, or your Atlas URI)
   - `JWT_SECRET` — a random secret string for signing JWTs
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — seeded admin credentials
   - `EMPLOYEE_EMAIL`, `EMPLOYEE_PASSWORD` — seeded front-desk credentials
   - `DOCTOR_IMAGE_BASE_URL` — approved external image database host used by the server proxy
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — **test-mode** Stripe keys

### Client

1. Copy the example env file:
   ```bash
   cp client/.env.example client/.env
   ```
2. The defaults should work for local development.

## Running the App

### Without Docker

Open two terminals:

**Server** (terminal 1):
```bash
cd server
npm install
npm run dev
```
Server runs at http://localhost:4000. Test it: `GET http://localhost:4000/api/health`

**Client** (terminal 2):
```bash
cd client
npm install
npm run dev
```
Client runs at http://localhost:5173.

### With Docker

```bash
docker compose up --build
```
- Client: http://localhost:5173
- Server: http://localhost:4000

> **Note:** Make sure `server/.env` and `client/.env` files exist before running Docker.

Docker notes:

- There is no database container. With a local MongoDB, the server container cannot reach `127.0.0.1` on your machine. Use `host.docker.internal` in `MONGODB_URI` (for example `mongodb://host.docker.internal:27017/clinicflow`), or use Atlas.
- `VITE_API_URL` is baked into the client at build time. `docker-compose.yml` passes it as a build argument and defaults to `http://localhost:4000/api`; export `VITE_API_URL` before `docker compose up --build` to change it.
- Seed from a second terminal with `docker compose exec server npm run seed`.
- Keep `CLIENT_ORIGIN` at `http://localhost:5173` so cookies and CORS match the browser origin.

## Running Tests

```bash
cd server && npm test
cd client && npm test
```

Server tests use Supertest and mongodb-memory-server, so they never touch Atlas or live Stripe. On the first run mongodb-memory-server downloads `mongod`; behind a restrictive network, point `MONGOMS_SYSTEM_BINARY` at a local binary.



## Seeding the Database

After setting `MONGODB_URI`, admin credentials, and employee credentials in `server/.env`:

```bash
cd server
npm run seed          # seed the whole clinic (all models)
```

Seed data lives in `server/seeds/data/` (`specialties.json`, `doctors.json`) and the CLIs live in `server/seeds/`. That folder is tooling: it is type-checked and linted but excluded from the production `dist/` build. Run every command from `server/`.

- `npm run seed` clears/recreates the seeded collections (specialties, doctors, appointments, payments, visits, prescriptions, webhook events) and upserts all seed accounts. It does **not** delete other users.
- The seed team is 6 doctors in 5 specialties, each with a bio, services, and languages.
- One seed call covers past, today, and future appointments, every appointment and payment status, two visits with prescriptions, a time-off range, guest appointments marked as booked by the front desk, and sample Stripe webhook events, so every screen has data.
- `npm run staff:create -- --email ... --password ... [--name ...]` creates an extra front-desk employee.
- `npm run db:reset` is a **dangerous local-only** full reset (type `RESET` to confirm; refuses non-local URI without `--force`). Run `npm run seed` after it.

The seed creates admin and employee logins from env, plus a doctor login (`doctor@clinic.test`) linked to a seeded doctor and two patient logins (`patient1@clinic.test`, `patient2@clinic.test`). Their dev-only passwords are in [`server/seeds/README.md`](server/seeds/README.md).

## Linting and Formatting

```bash
# In either server/ or client/:
npm run lint
npm run format        # auto-fix formatting
npm run format:check  # check formatting without fixing
```

## Folder Structure

```
/
├── client/          React + TypeScript + Vite + Bootstrap RTL
├── server/          Node.js + Express + TypeScript + Mongoose
├── design/          Optional reference screenshots
├── docs/BUSINESS-LOGIC.md  Business rules and the presentation summary
├── docker-compose.yml
├── README.md
├── requirements.md  User stories and the technical contract
├── architecture.md  System structure and data model
└── AGENTS.md        Agent rules and constraints
```

## Accounts and Roles

- Patients register at `/register` and land on their appointments.
- The admin account is created by `npm run seed` from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; log in at `/login` and you are redirected to `/admin`.
- The front-desk account is created by `npm run seed` from `EMPLOYEE_EMAIL` and `EMPLOYEE_PASSWORD`; it lands on `/employee/appointments`.
- Extra front-desk accounts: `npm run staff:create ...` or the admin staff UI.
- Doctor account: `npm run seed` creates `doctor@clinic.test` linked to a seeded doctor; the admin can still create/link others from the doctor form.

See [`server/seeds/README.md`](server/seeds/README.md) for the full account/reference table.

## Payments (Stripe test mode)

Online payment uses Stripe hosted checkout in **test mode** only. Cash is recorded by the front desk at the doctor's fixed fee with no amount input.

1. Put test keys in `server/.env`: `STRIPE_SECRET_KEY` (`sk_test_...`) and `STRIPE_WEBHOOK_SECRET` (`whsec_...`).
2. Forward webhooks to the local API:
   ```bash
   stripe listen --forward-to localhost:4000/api/payments/webhook
   ```
3. Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` and restart the server.
4. Book a slot with الدفع أونلاين and pay with `4242 4242 4242 4242`, any future expiry date, and any CVC.

A checkout that is not completed within 15 minutes expires and its slot returns to the public list. Refunds are issued from the admin payments panel against the same test-mode account. Webhook signatures are verified, and events are applied idempotently.

## Known Limitations

- Docker Compose has no database service, so a local MongoDB needs `host.docker.internal` in `MONGODB_URI`; otherwise use Atlas. The container flow was not verified in the build environment because Docker was unavailable there.
- Doctor images depend on the external `DOCTOR_IMAGE_BASE_URL` host; without it the seeded SVG fallback is shown.
- Stripe features need test-mode keys and the Stripe CLI for webhooks. Automated tests use fixtures and never call Stripe, Atlas, or the image host.
- Times are stored in UTC and shown in Cairo time; no other timezone is supported.
- The `ADMIN_*` and `EMPLOYEE_*` passwords come from `.env` and are not rotated by the app.

## API

See [requirements.md](requirements.md) for the user stories and API contract, [architecture.md](architecture.md) for the data model and flows, and [docs/BUSINESS-LOGIC.md](docs/BUSINESS-LOGIC.md) for the business rules. Clinic details are served by `GET /api/clinic`.

## Git Workflow

- One branch per phase: `phase-0-setup`, `phase-1-api-core`, etc.
- Work is tracked in GitHub issues #5–#16 with `frontend` and `backend` labels.
- Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`
- Merge into `main` only through reviewed pull requests; keep history linear with rebase-and-merge.
