# Seeding & local scripts

This folder holds the seed data, the seed logic, and the small ops CLIs. It is
tooling, not part of the server runtime: `tsconfig.build.json` compiles `src/`
only, so nothing here ends up in `dist/`.

## Layout

- `data/specialties.json` — seeded specialties (fixed list).
- `data/areas.json` — seeded areas (fixed list).
- `data/doctors.json` — seeded doctor profiles (name/title/fee/schedule key).
  Schedule keys are resolved by `schedules.ts`.
- `data.ts` — JSON loaders; resolves `data/` relative to this file, so the
  scripts do not depend on the current working directory.
- `seed.ts` — `runSeed` (base data plus sample appointments, or demo data).
- `staff.ts` — `runStaffCreate` (employee account only).
- `reset.ts` — `runDbReset` plus the local-URI guard.
- `cli.ts` — the single entry point for every command below.

## Commands

Run from `server/`:

```bash
npm run seed          # reset seed data + admin/employee users
npm run seed:demo     # same as seed, plus demo appointments/payments
npm run staff:create -- --email staff@example.com --password "StrongPass123" --name "موظف الاستقبال"
npm run db:reset      # DANGER: deletes clinic data; local MongoDB only unless --force, asks to type RESET
```

`db:reset` refuses a non-local `MONGODB_URI` unless you pass `--force`, and
prompts for confirmation (type `RESET`) unless you pass `--yes`.

All commands share one process lifecycle: `cli.ts` connects per command and
disconnects once at the end.

## Default dev accounts (local)

Credentials come from `server/.env` (see `server/.env.example`). Do **not**
commit real passwords.

| Role | Email (default) | Password | How it's created |
|---|---|---|---|
| Admin | `ADMIN_EMAIL` from `.env` (example: `admin@clinic.test`) | `ADMIN_PASSWORD` from `.env` | `npm run seed` / `npm run seed:demo` (upserted) |
| Employee (front desk) | `EMPLOYEE_EMAIL` from `.env` (example: `employee@clinic.test`) | `EMPLOYEE_PASSWORD` from `.env` | `npm run seed` / `npm run seed:demo` (upserted) |
| Extra employee | you choose | you choose | `npm run staff:create -- --email ... --password ...` (or admin UI) |
| Doctor | set by admin when linking/creating | set by admin | Admin UI (Doctors → account). Not seeded. |
| Patient | self-registers | self-chosen | `/register` in the app |

Notes:
- `npm run seed` recreates specialties/areas/doctors and sample appointments
  and upserts the admin+employee users from env. It clears seeded collections
  (payments/appointments/doctors/specialties/areas) but does **not** delete
  other users.
- `db:reset` deletes users too (full local reset). Run `npm run seed` after it.
- Doctor accounts are never seeded; an admin links/creates them.
