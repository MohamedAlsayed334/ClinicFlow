# Future options — parking lot

Status: **pending owner review**. Tick an item to say you want it added; leave it unticked to keep it out of v1.

These are not bugs and not omissions from the current contract. They are capabilities that were deliberately excluded from v1. ClinicFlow is being built step by step into a working local clinic application; this list is where post-v1 options wait for a decision.

After you filter this file, each ticked item will be folded into `requirements.md`, `architecture.md`, the diagrams, `PHASES.md`, and the issues before implementation continues.

## Identity and access

- [ ] **F1 — Password recovery**
  - Why excluded: no email/SMS provider is inside the [AGENTS.md technology boundary](../AGENTS.md); adding one needs a new service, package, and secrets.
  - To add: choose a provider, get approval for the dependency, define reset-token expiry and Arabic messages, then add API, UI, and dedicated tests.

- [ ] **F2 — Email verification**
  - Why excluded: same provider boundary as F1, and accounts are created locally by admin or self-registered patients.
  - To add: email provider approval, verification-token flow, resend rules, and guarded access until verified.

- [ ] **F3 — SMS notifications or verification**
  - Why excluded: no SMS provider is allowed; booking confirmations currently rely on the on-screen code.
  - To add: approve an SMS provider, define Arabic templates, consent rules, and failure handling.

- [ ] **F4 — Employee self-registration**
  - Why excluded: registration always creates a patient (`FR-A6`). Self-registration would let anyone become front-desk staff.
  - To add: an approval workflow, invitation codes, or admin approval before the `employee` role is granted.

- [ ] **F5 — Doctor self-registration**
  - Why excluded: you chose admin-created doctor accounts (`FR-AD6`) so clinical access is granted deliberately.
  - To add: registration plus admin approval and a link to an existing `Doctor` profile before clinical endpoints unlock.

- [ ] **F6 — Employee management UI**
  - Why excluded: employee/admin accounts are seeded from env; doctor accounts are created in the admin doctor form. A separate staff CRUD module is not needed for v1 reception work.
  - To add: admin create/edit/disable staff, role assignment rules, and tests that staff cannot escalate their own role.

- [ ] **F7 — Multiple languages**
  - Why excluded: Arabic-only RTL is a fixed product decision; all strings live in the Arabic content files.
  - To add: a locale layer, English content files, direction switching, and tests for both locales.

## Payments

- [ ] **F8 — Real or live payment charges**
  - Why excluded: Stripe is approved only in test mode; live keys and live charges are forbidden.
  - To add: explicit owner approval, live keys kept only in `.env`, a safe rollout plan, and no committed secrets.

- [ ] **F9 — Payment providers other than Stripe test mode**
  - Why excluded: the Stripe npm SDK is the single approved exception to the package allowlist.
  - To add: approve a new SDK, extend the `Payment` model and webhook contract, and add equivalent signature/refund tests.

## Clinical records

- [ ] **F10 — Clinical access for employees or admins**
  - Why excluded: you chose doctor-writes / patient-reads. Admin manages the system but cannot read or edit note text; employee has no clinical access.
  - To add: redefine the role matrix, add scoped read/write rules and audit trails, and update the doctor-isolation tests.

- [ ] **F11 — Vitals and measurements**
  - Why excluded: you selected notes, history, and prescriptions only.
  - To add: a `Vitals` model, doctor entry form, patient display, validation ranges, and tests.

- [ ] **F12 — Lab and imaging requests**
  - Why excluded: not selected in the clinical-scope decision.
  - To add: request model and status lifecycle, doctor order form, patient visibility rules, and tests.

- [ ] **F13 — Referrals and follow-up visits**
  - Why excluded: not selected in the clinical-scope decision.
  - To add: referral fields on a visit, follow-up dates, reminder rules, and tests.

- [ ] **F14 — Reviews and ratings**
  - Why excluded: ratings are static seeded fields; a review system needs moderation and a new model.
  - To add: review model, patient eligibility rules, moderation, and public rating calculations.

## Images

- [ ] **F15 — Doctor photo upload by patients**
  - Why excluded: images are admin-set references to the external image database. Patient uploads would introduce untrusted content and storage.
  - To add: upload validation, size/type limits, moderation or scan rules, and approved storage.

- [ ] **F16 — Unapproved external image hosts**
  - Why excluded: only `DOCTOR_IMAGE_BASE_URL` is fetched, and only by the server proxy. Other hosts create SSRF/tracking risks and break the no-CDN rule.
  - To add: an explicit host allowlist, proxy hardening, and Arabic error states for unreachable images.

## Data and delivery

- [ ] **F17 — Managing specialties or areas from the UI**
  - Why excluded: they are fixed seeded lists; admin scope is doctors, schedules, fees, appointments, and payments.
  - To add: admin CRUD for both lists, impact rules for existing doctors/filters, and API tests.

- [ ] **F18 — Linking old guest bookings to a new account**
  - Why excluded: guest bookings are intentionally anonymous and never merged later. Linking creates identity and privacy edge cases.
  - To add: a verified claim flow using code + mobile, ownership rules, and audit records.

- [ ] **F19 — Production deployment**
  - Why excluded: the app runs locally with `npm run dev` or `docker compose up`; Atlas is the demo/grading target. This is a working application built step by step, not a throwaway demo.
  - To add: hosting, secrets management, HTTPS, backups, monitoring, and a deployment runbook.

## How to filter

1. Tick the options you want to bring into scope.
2. Tell me whether each ticked item is for **v1 now** or **later after the current plan**.
3. I will update the contract, diagrams, phases, and issues to match before any implementation continues.
