# Seeding & local scripts

This folder holds the seed data, the seed logic, and the small ops CLIs. It is
tooling, not part of the server runtime: `tsconfig.build.json` compiles `src/`
only, so nothing here ends up in `dist/`.

## Commands

Run from `server/`:

```bash
npm run seed          # seed the whole clinic (all models)
npm run staff:create -- --email staff@example.com --password "StrongPass123" --name "موظف الاستقبال"
npm run db:reset      # DANGER: full local reset; asks to type RESET, blocks non-local URIs unless --force
```

There is one seed command. It always writes the full dataset below, so every
screen and every status has data to show.

## What `npm run seed` creates

- 6 doctors with their specialties, bios, services, and languages from `data/*.json`.
- 10 appointments spread over the past, today, and the next two days:
  - all statuses: `confirmed`, `cancelled` (by patient, admin, employee), and `no_show`
  - a mix of guest bookings and logged-in patients
  - guest bookings store the front-desk employee as `bookedBy`
  - checked-in past visits for the doctor workspace
- 10 payments covering every status: `pending`, `paid`, `refund_pending`,
  `refunded`, and `failed`, with cash and online methods. Today's dashboard has
  cash, online, and refund amounts.
- 2 visits with 3 prescriptions for the checked-in appointments.
- 1 future time-off range on the second doctor.
- 2 Stripe webhook events (`processed` and `failed`) to exercise the event log.
- All five login accounts listed below.

Seed is idempotent for seed data: it clears seeded collections
(prescriptions, visits, payments, appointments, doctors, specialties,
webhook events) and upserts the seed accounts. It does **not** delete other
users, so staff/doctors you create later survive a re-seed.

## Seeded accounts (local only)

Admin and employee credentials come from `server/.env` (see
`server/.env.example`). Doctor and patient accounts use fixed dev-only
passwords. Do **not** commit real passwords.

| Role | Email | Password | How it's created |
|---|---|---|---|
| Admin | `ADMIN_EMAIL` from `.env` (example: `admin@clinic.test`) | `ADMIN_PASSWORD` from `.env` | `npm run seed` (upserted) |
| Employee (front desk) | `EMPLOYEE_EMAIL` from `.env` (example: `employee@clinic.test`) | `EMPLOYEE_PASSWORD` from `.env` | `npm run seed` (upserted) |
| Doctor | `doctor@clinic.test` | `DoctorPass123` | `npm run seed` (linked to the first seeded doctor) |
| Patient 1 | `patient1@clinic.test` | `PatientPass123` | `npm run seed` |
| Patient 2 | `patient2@clinic.test` | `PatientPass123` | `npm run seed` |
| Extra employee | you choose | you choose | `npm run staff:create -- --email ... --password ...` (or admin UI) |

Notes:
- `npm run db:reset` deletes users too (full local reset). Run `npm run seed`
  after it.
- The doctor account is linked through `Doctor.userId`, so the doctor workspace
  shows that doctor's appointments and visits.
- Patient accounts are linked through `Appointment.user` and `Visit.patientId`,
  so `/me/records` shows their visits and prescriptions.

## Layout

- `data/specialties.json` — seeded specialties (fixed list).
- `data/doctors.json` — seeded doctor profiles (name/title/fee/bio/services/languages/schedule key).
  Schedule keys are resolved by `schedules.ts`.
- `data.ts` — JSON loaders; resolves `data/` relative to this file, so the
  scripts do not depend on the current working directory.
- `seed.ts` — `runSeed` for every model.
- `staff.ts` — `runStaffCreate` (employee account only).
- `reset.ts` — `runDbReset` plus the local-URI guard.
- `cli.ts` — the single entry point for every command above.
