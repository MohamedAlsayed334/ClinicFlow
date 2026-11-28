# ClinicFlow


## About

**طبّي (Tabby)** is an Arabic, RTL clinic application built step by step. Patients search for doctors by specialty and area, pick a 30-minute slot, book as guests or with an account, and see their appointments and medical history. They pay online through Stripe test-mode checkout or offline at the clinic. Front-desk employees check patients in and record cash at the doctor's fixed fee. Doctors see their assigned patients, read patient history, and write visit notes and prescriptions. Admins manage doctors, accounts, schedules, fees, appointments, and refunds through a dashboard.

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

## Running Tests

```bash
cd server && npm test
cd client && npm test
```

## Seeding the Database

After setting `MONGODB_URI`, admin credentials, and employee credentials in `server/.env`:

```bash
cd server
npm run seed
```

The seed is idempotent and recreates specialties, areas, doctors, appointments, payments, the admin user, and the employee user. Doctor accounts are created later by an admin and are not seeded.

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
├── docs/diagrams/   Numbered PlantUML sources plus rendered SVG and PNG images
├── docs/FUTURE-OPTIONS.md  Parking lot for post-v1 options
├── docker-compose.yml
├── README.md
├── requirements.md  User stories and the technical contract
├── architecture.md  System structure, data model, and diagrams
├── PHASES.md        Build order, status, and gates
└── AGENTS.md        Agent rules and constraints
```

## API

See [requirements.md](requirements.md) for the user stories and API contract, [architecture.md](architecture.md) for the data model, flows, and embedded diagrams, and [docs/FUTURE-OPTIONS.md](docs/FUTURE-OPTIONS.md) for optional additions under review.

## Git Workflow

- One branch per phase: `phase-0-setup`, `phase-1-api-core`, etc.
- Work is tracked in GitHub issues #5–#16 with `frontend` and `backend` labels.
- Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`
- Merge into `main` only through reviewed pull requests; keep history linear with rebase-and-merge.
