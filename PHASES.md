# PHASES — build order and gates

Work one phase at a time. Each phase has an **entry gate** (what must be true before starting), a **work prompt** (what the agent implements), and an **exit gate** (what must be true before merging). The agent reads `AGENTS.md`, `requirements.md`, and `architecture.md` before starting.

Change nothing outside the current phase. If a phase is blocked, stop and report instead of stacking the next phase on top.

## Current status

| Phase | Branch / PR | Scope | Status |
|---|---|---|---|
| 0 | `phase-0-setup`, PR #1 | Repo setup and tooling | **Merged** |
| 1 | `phase-1-api-core`, PR #3 | API core | **Merged** |
| 2 | `phase-2-auth-booking` | Auth, doctor accounts, appointments, employee, payments, clinical records, admin API | **Merged** — issues #6, #8, #10, #11, #13 |
| 3 | `phase-3-client-foundation` | Client foundation and home | **Merged** — issue #5 |
| 4 | `phase-4-public-pages` | Public pages with payment choice | **Merged** — issue #7 |
| 5 | `phase-5-accounts-admin` | Patient, doctor, employee, and admin pages | **Merged** — issues #9, #12, #14, #16 |
| 6 | `phase-6-polish` | Polish, QA, docs | **In progress** — issue #15 |
| 7 | `phase-7-closed-loop` | Rate limits, staff management, reschedule, no-show, time off, dashboard metrics, seed scripts | **In progress** — steps 1-5 merged (PRs #34-#36); step 6 (scripts/docs) in progress |

PR #2 was closed because its commits predated the rebase of Phase 0; PR #3 carries the identical Phase 1 tree on top of current `main`. PR #4 is merged and carries the requirements refresh, including the doctor role, clinical records, and doctor images.

Work is tracked as 12 labelled GitHub issues: #5–#16. Backend issues carry `backend`, frontend issues carry `frontend`, and #15 carries both. Optional post-v1 options are parked in [docs/FUTURE-OPTIONS.md](docs/FUTURE-OPTIONS.md).

## Owner prerequisites

- Node.js 20+ and Git installed.
- MongoDB available: local `mongod` on port 27017 for development, or an Atlas cluster for the final verification run.
- Stripe **test-mode** keys before payment work: `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `server/.env`. Never use live keys or commit keys.
- Employee seed credentials: `EMPLOYEE_EMAIL` and `EMPLOYEE_PASSWORD` in `server/.env`. Admin credentials come from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- `DOCTOR_IMAGE_BASE_URL` in `server/.env` points to the approved external image database host. The local `client/public/images/doctor-default.svg` is the fallback when an image is missing.
- `design/` screenshots are optional reference material; they no longer block the client foundation.
- Docker Desktop optional until final verification.

---

## Phase 0 — Repo setup (done)

**Entry gate:** empty repository with a README heading.

**Work completed:** Vite + React + TypeScript client with Bootstrap RTL, Cairo, React Router, and a placeholder home; Express + TypeScript server with `/api/health`, central error handler, env loading, and Mongoose connection; ESLint, Prettier, Vitest, Dockerfiles, `docker-compose.yml`, `.env.example` files, and root documentation.

**Exit gate:** `npm run dev` works in both apps, `/api/health` returns OK, `docker compose up` starts both, lint and tests pass. Verified locally against MongoDB on port 27017. Atlas connectivity remains an owner check.

---

## Phase 1 — API core (done)

**Entry gate:** Phase 0 merged and green.

**Work completed:** Mongoose models with a unique partial confirmed-slot index; Arabic messages and validation helpers; pure Luxon slot generator; idempotent seed script; `GET /api/metadata`, `GET /api/doctors`, `GET /api/doctors/:id`, `GET /api/doctors/:id/slots`; Supertest integration tests.

**Exit gate:** 25/25 server tests pass, seed produces 24 doctors with about 12 pediatric doctors in مدينة نصر, slots are UTC ISO strings. The database-dependent acceptance check is an owner command (`cd server && npm run seed`) because no Atlas credentials were used by the agent.

**Carry-over:** model-level schedule validators landed in Phase 2; the health failure test lands in Phase 6.

---

## Phase 2 — Auth, appointments, employee, payments, clinical records, and admin API (done)

**Branch:** `phase-2-auth-booking`

**Entry gate:** `main` contains Phases 0 and 1 and both apps pass lint, format check, tests, and build. `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `EMPLOYEE_EMAIL`, `EMPLOYEE_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `DOCTOR_IMAGE_BASE_URL` are present in `server/.env`.

**Prompt:**

```
Read AGENTS.md, requirements.md, architecture.md, and PHASES.md. Do Phase 2 on
branch phase-2-auth-booking. The Stripe npm SDK is the approved exception to the
package allowlist. Use test mode only; never commit keys or image credentials.

Build in server/:
1. Auth: register (patient only), login, logout, me with bcrypt, JWT in an
   httpOnly cookie, login rate limiting, helmet, cookie-parser, and CORS with
   credentials. Roles: patient, doctor, employee, admin. Add optionalAuth,
   requireAuth, requirePatient, requireDoctor, requireEmployee, and
   requireAdmin. Admin passes employee guards but not clinical write guards.
2. Doctor accounts: admin-only create/link endpoint that links a doctor user to
   a Doctor profile. Employee and admin accounts come from env. No doctor
   self-registration.
3. Doctor images: GET /api/doctors/:id/image proxies only DOCTOR_IMAGE_BASE_URL
   and streams the image; invalid host is rejected and missing image returns
   404 so the client can fall back to doctor-default.svg.
4. Appointments: POST /api/appointments with optional auth, 8-character codes,
   double-booking protection via the unique partial index (translate
   duplicate-key errors to SLOT_TAKEN), lookup, guest cancel, my appointments,
   and patient cancel with the 3-hour rule. Store checkedInAt and checkedInBy.
5. Employee API: GET /api/employee/appointments,
   POST /api/employee/appointments/:code/check-in, and
   POST /api/employee/appointments/:code/payment. Employees find patients by
   code + mobile, check in even when unpaid, and record cash at the doctor's
   current consultationFee with no amount input. They cannot charge or refund
   online payments, change fees, manage doctors, cancel appointments, or read
   clinical notes.
6. Payments: POST /api/payments/checkout creates a Stripe hosted checkout
   session; POST /api/payments/webhook verifies the signature, is idempotent by
   event id, and is the only path that marks an online payment paid. Separate
   Payment collection mirrored as appointment.paymentStatus. Cancelling a paid
   online appointment triggers a Stripe refund (refund_pending then refunded
   via webhook); cash refunds are recorded manually. Auto-cancel unpaid online
   appointments after 15 minutes with cancelledBy "system". Admin can correct
   a recorded payment amount and change doctor consultation fees.
7. Clinical API: doctor appointment list, patient history for patients assigned
   to that doctor, visit notes (only for the doctor's own checked-in
   appointment), author-only visit edits, prescriptions attached to owned
   visits, and GET /api/me/records for patients. Keep clinical access in a
   dedicated service with role and ownership checks and audit fields.
8. Admin API: doctor list/create/edit/schedule-replace/soft-delete with the
   future-appointments check and schedule validation, appointments list with
   filters, cancel any appointment, payment view, and amount correction.
9. Encode weeklySchedule validation in the Doctor model: one entry per day,
   startTime < endTime, and 30-minute boundaries.

Tests: concurrent booking of one slot (exactly one success), cancellation at
and just under 3 hours, wrong-phone lookup returning 404, ownership checks,
non-admin rejection on every employee, clinical, and admin endpoint, doctor
isolation, visit-requires-check-in, prescription ownership, patient record
isolation, image host allowlist, webhook invalid signature, webhook replay
idempotency, refund flow, 15-minute expiry, and fixed cash fee. Finish with the
phase report from AGENTS.md.
```

**Exit gate:** full HTTP flow works (register → login → book → online checkout or cash → check-in → visit note → prescription → list → cancel with refund), concurrent-booking test passes, non-admin cannot reach employee, clinical, or admin routes, and all verification commands exit 0.

---

## Phase 3 — Client foundation

**Branch:** `phase-3-client-foundation`

**Entry gate:** Phase 2 merged; server API contract stable. `design/` screenshots may be supplied as optional visual references but do not block this phase.

**Prompt:**

```
Read AGENTS.md, requirements.md, architecture.md, and any screenshots present in
design/. Do Phase 3 on branch phase-3-client-foundation.

Build in client/:
1. theme.css with variables sampled from the screenshots, Bootstrap RTL
   overrides, global RTL, and Cairo font setup.
2. Typed API client: fetch wrapper with credentials and error parsing into the
   requirements.md error shape, with an Arabic fallback message.
3. Auth context and route guards for patient, doctor, employee, and admin.
4. Responsive header and footer per requirements.md, with role-aware navigation.
5. Reusable Button, Card, Chip, FormField, Spinner, EmptyState, ErrorState,
   Alert, Pagination, Avatar, DoctorImage, PaymentBadge, and CheckInBadge
   components. DoctorImage uses the API proxy and falls back to the seeded SVG.
6. Arabic content file, client phone validation helper with the same tests as
   the server, and all routes from requirements.md as placeholders.

Verify at 390px and desktop. Add tests for FormField, Chip selection, and the
phone helper. Finish with the phase report.
```

**Exit gate:** every route renders a placeholder inside the real layout, the header works on mobile, and component tests pass.

---

## Phase 4 — Public pages

**Branch:** `phase-4-public-pages`

**Entry gate:** Phase 3 merged; public endpoints and checkout endpoint verified.

**Prompt:**

```
Read AGENTS.md, requirements.md, architecture.md, and compare with design/.
Do Phase 4 on branch phase-4-public-pages.

Build:
1. Home with hand-written inline SVG hero, metadata-driven search card,
   popular specialties, and suggested doctors.
2. Results with count, active chips, filters, sort, pagination, doctor cards,
   and URL query-param state.
3. Doctor/booking page in the order from requirements.md: day chips, time
   chips, patient form, cash/online choice, summary, confirm button last.
   Handle SLOT_TAKEN with an inline alert, slot refresh, and cleared selection.
4. Confirmation page with code, payment status, check-in badge, and online
   checkout link; guest lookup/cancel with confirmation dialog.
5. Stripe return handling: show paid, pending, or expired state in Arabic.

Apply the UI rules from AGENTS.md and keep 390px free of horizontal scroll.
Add React Testing Library tests for search form, slot selection, booking form
validation, payment choice, and confirmation rendering. Do not build auth,
employee, or admin pages yet. Finish with the phase report.
```

**Exit gate:** a guest can search, pick a slot, choose cash or online, book, see the code, look the booking up, and cancel it on desktop and at 390px.

---

## Phase 5 — Accounts, employee desk, appointments, admin UI

**Branch:** `phase-5-accounts-admin`

**Entry gate:** Phase 4 merged; auth, employee, and admin APIs verified.

**Prompt:**

```
Read AGENTS.md, requirements.md, and architecture.md. Do Phase 5 on branch phase-5-accounts-admin.

Build:
1. Login and register with inline validation, server error mapping, and
   redirects (admin to /admin/doctors, employee to /employee/appointments,
   doctor to /doctor/appointments, patient to the previous page).
2. My appointments with upcoming/past lists, cancel hidden or disabled when
   canCancel is false, and read-only check-in and payment badges.
3. My records with read-only visit history and prescriptions, including empty
   and error states.
4. Employee desk: today's appointments, code + mobile lookup, check-in, cash
   recording at the fixed fee, and payment status badges. No amount input, no
   gateway actions, and no clinical note text.
5. Doctor workspace: today's and upcoming assigned appointments, patient file
   with history, visit note form, and prescription form. Only the authoring
   doctor may edit a visit.
6. Admin doctors table, doctor form with weekly schedule editor, fee, optional
   image reference, and account creation/link; appointments table with filters
   and admin cancel, payment view, and amount correction. No clinical note
   text is shown.

All patient, doctor, employee, and admin pages are guarded and responsive. Add
tests for login validation, route guards, employee fixed-fee recording, doctor
isolation, visit and prescription ownership, patient record isolation, and
schedule editor validation. Finish with the phase report.
```

**Exit gate:** an employee can check in a patient and record cash at the fixed fee; a doctor can open only their assigned patients, write a visit note, and add a prescription; a patient sees and cancels their own appointments and reads their own history with accurate badges; an admin can add a doctor with a schedule and account and correct a payment amount.

---

## Phase 6 — Polish, QA, docs

**Branch:** `phase-6-polish`

**Entry gate:** Phases 0–5 merged; feature-complete product.

**Prompt:**

```
Read AGENTS.md, requirements.md, architecture.md, and PHASES.md. Do Phase 6 on branch phase-6-polish.

1. Audit every page for loading, error, empty, success, server-unreachable,
   unpaid, paid, refund_pending, slot-taken, no-image, and no-records states.
   Fix gaps.
2. Audit at 390px, 768px, and 1280px: no horizontal scroll, no clipped chips,
   touch targets at least 44px.
3. Update README.md with local/Atlas setup, Docker, seeding, Stripe test keys,
   DOCTOR_IMAGE_BASE_URL, tests, structure, and links to requirements.md,
   architecture.md, PHASES.md, and docs/FUTURE-OPTIONS.md.
4. Add docs/QA-CHECKLIST.md covering guest booking, logged-in booking,
   double-booking race, cancellation boundaries, wrong-phone lookup, offline
   cash recording, online checkout and webhook, refund flow, 15-minute expiry,
   employee role guards, doctor isolation, visit and prescription ownership,
   patient record isolation, doctor image fallback, admin doctor/schedule/
   account/cancel, and mobile.
5. Confirm docker compose up works from a clean clone after filling both
   .env files. Run all tests, lint, and format checks in both apps.
6. Add the missing health failure test and any other uncovered required test.

Finish with the phase report and known limitations.
```

**Exit gate:** a fresh clone runs with `docker compose up` and every QA checklist item passes.

## Phase 7 — Closed local clinic loop

**Branch:** `phase-7-closed-loop`

**Entry gate:** Phases 0–6 merged; the decision log in
[docs/DECISIONS.md](docs/DECISIONS.md) holds the agreed contract.

**Steps** (each one commit, each with the full verification gate):

1. Rate limits on registration, guest booking, guest lookup, guest cancel, and
   checkout, with dedicated tests and the requirements rows updated.
2. Admin staff management at `/admin/staff`: create an employee with a
   temporary password shown once, reset it, enable/disable. A disabled account
   is rejected immediately; an admin cannot disable itself and no role change
   is accepted from the UI.
3. Reschedule: same doctor, same code, at least 3 hours before the appointment,
   not after check-in, no money movement, from guest lookup, the employee desk,
   and admin appointments.
4. `no_show`: manual status from the employee desk and admin appointments;
   frees the slot, blocks check-in, no automatic refund.
5. Doctor time off: a date range that blocks slot generation; saving is refused
   with `409` while confirmed appointments exist inside the range.
6. Dashboard metrics: today's appointments per doctor, Cairo-day collections
   and refunds, and 30-day attendance, cancellation, and no-show rates.
7. Seed and scripts: `server/seeds/data/*.json` as the single seed source,
   one `seeds/cli.ts` entry for `seed`, `staff:create`, and `db:reset` with the
   local-only guard, plus the requirements and architecture updates that
   follow. The single `seed` command populates every model (all roles,
   appointment and payment statuses, visits, prescriptions, time off, webhook
   events) so every screen can be tested. Seed tooling is excluded from the
   production build.

**Exit gate:** a fresh clone can seed a demo clinic, an admin can run the whole
loop from the admin area, staff and doctors can run their own loops, and every
step's tests, lint, format check, and build pass in both apps.

## Between phases

- Verify commands yourself; a phase report is not proof.
- Read the diff and be able to explain every file.
- Merge only through a reviewed pull request. Keep `main` linear with rebase-and-merge.
- Fix a broken phase before starting the next one.
- Ask the owner before adding anything outside the `AGENTS.md` technology boundary; Stripe is the documented exception.
