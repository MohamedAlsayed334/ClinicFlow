# Decision log

Short architecture decision records for ClinicFlow. Newest first.

Format: **Context** (why a decision was needed), **Decision** (what was chosen),
**Consequences** (what it forces elsewhere), **Status**.

## ADR-001 — Rate limits on every sensitive public endpoint

**Date:** 2026-12-08
**Status:** Implemented
**Affects:** `requirements.md` FR-A2, NFR-S2; `server/src/middleware/rateLimit.ts`

**Context:** Only `POST /api/auth/login` was rate-limited. Guest booking,
guest lookup, guest cancel, registration, and online checkout were unlimited,
so a booking code plus a phone number could be probed without bound and
cancellations could be spammed.

**Decision:** Add one shared limiter factory and apply it per IP:

| Endpoint | Limit |
|---|---|
| `POST /api/auth/login` | 10 / 15 minutes (unchanged) |
| `POST /api/auth/register` | 20 / hour |
| `POST /api/appointments` | 30 / 15 minutes |
| `GET /api/appointments/lookup` | 20 / 15 minutes |
| `POST /api/appointments/cancel` | 10 / 15 minutes |
| `POST /api/payments/checkout` | 10 / 15 minutes |

The limits live in memory per process, return `429 RATE_LIMITED` with the
Arabic message, and key on the socket address. `TRUST_PROXY` stays off by
default and can be enabled for a known reverse proxy.

**Consequences:** No shared store across processes, so horizontally scaled
deployments would need a shared store. Any new public write endpoint must add
a limiter and a test.

## Agreed design decisions for Phase 7 (not implemented yet)

These were settled with the owner on 2026-12-08 and are the contract for the
remaining Phase 7 steps. Each becomes an ADR when it ships.

| Area | Decision |
|---|---|
| Scope | A closed local clinic loop: booking → payment → reception → visit → prescription → history → cancel/refund, plus staff management and operating tools. No external providers, Stripe test mode only. |
| Staff accounts | The admin manages employee accounts from `/admin/staff`: create with a temporary password shown once, reset it, and enable/disable. Admins stay env-seeded. No self-registration and no role change from the UI. A disabled account is rejected immediately, even with a valid cookie. |
| Reschedule | Same doctor, same booking code, at least 3 hours before the appointment, not after check-in, no money movement. Available from guest lookup, the employee desk, and admin appointments. |
| No-show | A new `no_show` status set manually by the employee or admin. It frees the slot, blocks later check-in, and appears in history and reports. No automatic refund. |
| Doctor time off | A date range per doctor that blocks slot generation. Saving it is refused with `409` while confirmed appointments exist inside the range. |
| Dashboard metrics | Today uses the Cairo day. Collections are paid cash and online payments minus refunds, with refunds shown in their own card. Attendance, cancellation, and no-show rates cover the last 30 days. |
| Seed and scripts | `server/seeds/data/*.json` is the single source for seeded specialties, areas, and doctors. Seed tooling lives in `server/seeds/`, is excluded from the production build, and shares one `cli.ts` entry point. A single `seed` command populates every model (accounts for all four roles, appointments in every status, all payment statuses, visits with prescriptions, time off, and webhook events) so every screen has data. `staff:create` creates employee accounts only. Non-local `MONGODB_URI` requires `--force`; `db:reset` always asks for confirmation. |
| Delivery | Phase 7 is split into ordered steps, each its own commit. Pull requests only on request. |
