# ClinicFlow (طبّي)

**طبّي (Tabby)** is an Arabic, right-to-left clinic booking web application. Patients search for doctors by specialty and area, pick a 30-minute slot within the next 7 days, and book. Booking works for guests (name and mobile number) and for registered patients. Admins manage doctors, weekly schedules, and appointments.

The full product definition is in [SPEC.md](SPEC.md). The build order is in [PHASES.md](PHASES.md). Contributor and agent rules are in [AGENTS.md](AGENTS.md).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Bootstrap 5 (RTL build), React Router, `@fontsource/cairo` |
| Backend | Node.js, Express, TypeScript, Mongoose, Luxon, bcrypt, jsonwebtoken |
| Database | MongoDB (local install, or MongoDB Atlas as an optional alternative) |
| Quality | ESLint, Prettier, Vitest, Supertest, mongodb-memory-server, React Testing Library |
| Containers | Docker, Docker Compose |

## Prerequisites

- Node.js 20 or newer (includes npm)
- Git
- MongoDB: either a local MongoDB Community Server, or a free MongoDB Atlas cluster (see below)
- Docker Desktop (optional, only for the Docker workflow)

## MongoDB setup

### Option A: local MongoDB (default)

1. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community).
2. Make sure the `mongod` service is running on the default port `27017`.
3. Use this connection string in `server/.env`:

   ```
   MONGODB_URI=mongodb://127.0.0.1:27017/clinicflow
   ```

### Option B: MongoDB Atlas (optional)

1. Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. Under Database Access, create a database user with a password.
3. Under Network Access, allow your current IP address.
4. Click Connect, choose Drivers, and copy the connection string.
5. Put your user, password, and a database name such as `clinicflow` in the string and use it as `MONGODB_URI` in `server/.env`.

## Environment setup

### Server

```bash
cp server/.env.example server/.env
```

On Windows PowerShell use `Copy-Item server/.env.example server/.env`.

Edit `server/.env`:

| Variable | Meaning |
| --- | --- |
| `PORT` | API port, default `4000` |
| `MONGODB_URI` | MongoDB connection string (local or Atlas) |
| `JWT_SECRET` | Long random string used to sign the auth cookie token |
| `CLIENT_ORIGIN` | Browser origin allowed by CORS, default `http://localhost:5173` |
| `ADMIN_EMAIL` | Email of the admin account created by the seed script |
| `ADMIN_PASSWORD` | Password of the admin account created by the seed script |
| `NODE_ENV` | `development` for local work |

Never commit `.env` files.

### Client

```bash
cp client/.env.example client/.env
```

On Windows PowerShell use `Copy-Item client/.env.example client/.env`.

`client/.env` contains one value, `VITE_API_URL=http://localhost:4000/api`. The default works for local development. Vite reads this value when the app is started or built.

## Run with npm (recommended for development)

Open two terminals.

Server:

```bash
cd server
npm install
npm run seed
npm run dev
```

The API runs at http://localhost:4000. Check it with `GET http://localhost:4000/api/health`.

Client:

```bash
cd client
npm install
npm run dev
```

The app runs at http://localhost:5173.

## Run with Docker

Docker support is documented here but has not been verified on the development machine used for Phase 6 (Docker was not installed there). Treat the first run as a check.

1. Create `server/.env` and `client/.env` as described above.
2. Start both services:

   ```bash
   docker compose up --build
   ```

3. Seed the database from a second terminal:

   ```bash
   docker compose exec server npm run seed
   ```

4. Open http://localhost:5173. The API is at http://localhost:4000.

Notes:

- There is no database container. With a local MongoDB, the server container cannot reach `127.0.0.1` on your machine. Use `host.docker.internal` in `MONGODB_URI` (for example `mongodb://host.docker.internal:27017/clinicflow`), or use Atlas.
- `VITE_API_URL` is baked into the client at build time. `docker-compose.yml` passes it as a build argument and defaults to `http://localhost:4000/api`. To change it, export `VITE_API_URL` in your shell before `docker compose up --build`.
- `CLIENT_ORIGIN` in `server/.env` must stay `http://localhost:5173` so cookies and CORS work.

## Seed the database

```bash
cd server
npm run seed
```

The seed script is idempotent. It clears and recreates specialties, areas, doctors, and sample appointments, and keeps or recreates the admin user. See [SPEC.md section 8](SPEC.md) for the exact data.

## Admin account

There is no admin registration in the UI. The admin account is created by `npm run seed` from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`. Log in with those values at `/login`; you are redirected to `/admin/doctors`.

## Run the tests

```bash
cd server
npm test

cd ../client
npm test
```

Server tests use Supertest and mongodb-memory-server, so they never touch your real database. Client tests use Vitest and React Testing Library.

Lint and format checks (run in `server/` or `client/`):

```bash
npm run lint
npm run format:check
npm run format
```

The client production build is `npm run build` inside `client/`.

A manual test checklist is in [docs/QA-CHECKLIST.md](docs/QA-CHECKLIST.md).

## Folder structure

```
/
  client/          React + TypeScript + Vite + Bootstrap RTL
    src/api/         typed API client
    src/components/  ui, layout, and admin components
    src/content/     ar.ts, all Arabic strings
    src/pages/       route pages and their tests
    src/styles/      theme.css, CSS variables and global styles
    src/utils/       validation, schedule, and date helpers
  server/          Node.js + Express + TypeScript + Mongoose
  design/          reference screenshots (read-only)
  docs/            QA checklist
  docker-compose.yml
  README.md
  SPEC.md          product and API specification
  PHASES.md        build order
  AGENTS.md        project rules
```

## API summary

All endpoints live under `/api`. Errors use `{ "error": { "code", "message", "fields?" } }` with Arabic messages. The complete contract, data model, and validation rules are in [SPEC.md section 6](SPEC.md).

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Public | `GET /metadata`, `GET /doctors`, `GET /doctors/:id`, `GET /doctors/:id/slots` |
| Appointments | `POST /appointments`, `GET /appointments/lookup`, `POST /appointments/cancel`, `GET /me/appointments`, `POST /me/appointments/:code/cancel` |
| Admin | `/admin/doctors` (list, create, update, schedule, delete), `/admin/appointments` (list, cancel) |

Key rules: slots are 30 minutes, booking horizon is 7 days, cancellation is allowed only at least 3 hours before the appointment, and double booking is prevented by a unique partial index.

## Git workflow

- One branch per phase (`phase-0-setup`, `phase-1-api-core`, and so on). Never commit directly to `main`.
- Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`.
- Before each commit run lint, format check, and tests.
- Merge into `main` through a pull request only after review.
