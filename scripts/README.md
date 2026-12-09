# Scripts & seed data

This folder holds the **human-readable seed data** and a quick reference for local/dev accounts.

## Data source of truth

- `scripts/data/specialties.json` — seeded specialties (fixed list).
- `scripts/data/areas.json` — seeded areas (fixed list).
- `scripts/data/doctors.json` — seeded doctor profiles (name/title/fee/schedule key/etc.). Schedule keys are resolved by `server/src/seedData.ts`.

The executable scripts live in this `scripts/` folder (they use the server's TypeScript/DB deps). Run them from `server/` via the npm scripts:

```bash
cd server
npm run seed          # reset seed data + admin/employee users (idempotent reset of seeded collections)
npm run seed:demo     # same as seed, plus extra demo appointments/payments
npm run staff:create -- --email staff@example.com --password "StrongPass123" --name "موظف الاستقبال"
npm run db:reset      # DANGER: deletes clinic data; local MongoDB only unless --force, asks to type RESET
```

`db:reset` refuses non-local `MONGODB_URI` unless you pass `--force`, and prompts for confirmation (type `RESET`) unless you pass `--yes`.

## Default dev accounts (local)

Credentials come from `server/.env` (see `server/.env.example`). Do **not** commit real passwords.

| Role | Email (default) | Password | How it's created |
|---|---|---|---|
| Admin | `ADMIN_EMAIL` from `.env` (example: `admin@clinic.test`) | `ADMIN_PASSWORD` from `.env` | `npm run seed` / `npm run seed:demo` (upserted) |
| Employee (front desk) | `EMPLOYEE_EMAIL` from `.env` (example: `employee@clinic.test`) | `EMPLOYEE_PASSWORD` from `.env` | `npm run seed` / `npm run seed:demo` (upserted) |
| Extra employee | you choose | you choose | `npm run staff:create -- --email ... --password ...` (or admin UI) |
| Doctor | set by admin when linking/creating | set by admin | Admin UI (Doctors → account). Not seeded. |
| Patient | self-registers | self-chosen | `/register` in the app |

Notes:
- `npm run seed` recreates specialties/areas/doctors and sample appointments and upserts the admin+employee users from env. It clears seeded collections (payments/appointments/doctors/specialties/areas) but does **not** delete other users.
- `db:reset` deletes users too (full local reset). Run `npm run seed` after it.
- Doctor accounts are never seeded; an admin links/creates them.
