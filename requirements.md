# ClinicFlow Requirements

ClinicFlow (Arabic: طبّي) is an Arabic-only, RTL web application for clinic appointments, front-desk check-in and payments, and doctor-led clinical records. This document is the single source of truth for **what** the product must do. Technical choices and structure live in [architecture.md](architecture.md); business rules live in [docs/BUSINESS-LOGIC.md](docs/BUSINESS-LOGIC.md); agent working rules live in [AGENTS.md](AGENTS.md).

Every capability is described as a user story in section 2 using the form **As a `<role>`, I want `<capability>`, so that `<benefit>`**, with `Given / When / Then` acceptance criteria. Section 4 keeps the detailed, testable technical contract and IDs so stories stay traceable to endpoints and tests.

## 1. Scope

| Item | Decision |
|---|---|
| Users | Guest, registered patient, doctor, front-desk employee, admin. Admin includes every employee capability. Doctor is the only role that writes clinical records. |
| Clinical model | Visit notes, prescriptions, and patient history. A patient reads only their own records. Admin manages the system but does not read or edit clinical note text. Employee has no clinical access. |
| Language and direction | Arabic UI only, RTL layout, Western digits (0-9) |
| Booking | Guest books with name + mobile; registration is optional; patients may also book with an account |
| Slot length | 30 minutes |
| Horizon | Today plus the next 6 Cairo days (7 days total) |
| Cancellation / reschedule / no-show | Guest and patient cancellation/reschedule only when the appointment starts at least 3 hours from now; admin may cancel any appointment and reschedule within the same time-off/3-hour rules; employee may not cancel but may reschedule/no-show. No-show is manual (employee/admin), frees the slot, blocks later check-in, and does not trigger a refund. |
| Guest lookup/cancel | Booking code + mobile number |
| Employee | Book an appointment for a patient at the desk (the employee name is stored as `bookedBy`), verify arriving patients by code + mobile, check them in, mark no-show, reschedule (same doctor, same rules), and record offline cash payment at the doctor's fixed fee. No doctor management, fee changes, card charges, online refunds, or clinical records. |
| Doctor | See today's and upcoming assigned appointments, open a patient's history, record a visit note, and issue a prescription. Doctor accounts are created by an admin, never by self-registration. |
| Payment | Patient chooses online or offline at booking. Online uses Stripe hosted checkout in **test mode** and is confirmed only by a signed webhook. Offline is recorded as cash by an employee at the clinic. Cancellation of a paid online appointment refunds through Stripe. |
| Admin | Manage doctors, weekly schedules, consultation fees, doctor bios, services, languages, photos and doctor accounts, front-desk staff accounts, appointments, and payment corrections; cancel/reschedule/no-show any appointment; perform all employee actions; view operational dashboard metrics. Specialties are a fixed seeded list; the clinic has one name, address, phone, and opening hours from a single source (`GET /api/clinic`). |
| Runtime | Local only: `npm run dev` or `docker compose up` |
| Database | MongoDB. Local MongoDB is supported for development; MongoDB Atlas is the target for grading/demo |
| Timezone | Business logic uses `Africa/Cairo`; storage uses UTC; Luxon handles conversion |
| Doctor profile | Name, title, specialty, experience, fee, Arabic bio, service list, languages, weekly schedule, and optional photo. There is no rating or review system. |
| Doctor photos | Optional admin-set reference to an image in the approved external image database. The browser receives it through our server proxy; when absent, the client shows the seeded default at `client/public/images/doctor-default.svg`. No other external image host and no patient upload. |

## 2. User stories

### 2.1 Guest

**US-G1 — Find a suitable doctor**

As a guest, I want to search doctors by specialty and see their next available slot, so that I can choose the right appointment without registering.

- Given the public catalogue is loaded, when I open the results page, then I see a count, filter chips, sort control, pagination, and doctor cards with a next-available slot.
- Given I change a filter or sort, when the results refresh, then the URL query string reflects it so the page can be shared.
- Given no doctor matches, when results load, then I see an Arabic empty state instead of a blank page.

**US-G2 — Book without an account**

As a guest, I want to enter my name and mobile, choose cash or online payment, and confirm a slot, so that I can reserve a visit without creating a password.

- Given I pick an exact generated future slot, when I submit my details, then I receive an 8-character booking code and a confirmation page.
- Given another guest already took the slot, when I submit, then I see an Arabic slot-taken alert, the slots refresh, and my selection is cleared.
- Given I choose online payment, when the appointment is created, then Stripe test checkout starts while the slot stays reserved for 15 minutes.

**US-G3 — Find my booking again**

As a guest, I want to enter only my booking code and mobile number, so that I can review my appointment without an account.

- Given a wrong code or a wrong mobile, when I look up, then both return the same Arabic not-found response so codes cannot be probed.
- Given correct details, when I look up, then I see doctor, date, time, clinic, check-in badge, payment badge, and whether I can cancel.

**US-G4 — Cancel or reschedule a distant appointment**

As a guest, I want to cancel or reschedule my appointment when it is far enough away, so that I can fix a conflict without losing my booking code.

- Given the appointment starts at least 3 hours from now, when I confirm cancellation, then it is cancelled and the slot is released.
- Given the appointment starts at least 3 hours from now, when I reschedule to another available slot for the same doctor, then the same booking code is kept, the old slot is released, and no money movement happens.
- Given the appointment starts in less than 3 hours, when I try to cancel or reschedule, then the action is blocked with an Arabic explanation.

### 2.2 Patient

**US-P1 — Create and use an account**

As a visitor, I want to register and log in as a patient, so that my bookings and medical history stay attached to me.

- Given I register, when I submit valid details, then a patient account is created with a hashed password and an httpOnly JWT cookie.
- Given I try to register as an employee, doctor, or admin, when the request is sent, then it is rejected; only seeded/admin-created staff accounts exist.
- Given I log in, when I log out, then the cookie is cleared and protected routes reject me.

**US-P2 — Book with my details prefilled**

As a patient, I want my name prefilled when I book, so that I can reserve faster and keep the booking on my account.

- Given I am logged in, when I open the booking form, then my name is prefilled and the appointment stores my user id.
- Given I book as a guest, when I later register, then the old guest booking is not linked to my account.

**US-P3 — Track my appointments**

As a patient, I want to see upcoming and past appointments with check-in and payment badges, so that I know what is coming and what was paid.

- Given I open my appointments, when data loads, then upcoming are ascending, past are descending, and badges reflect cash, online, refund pending, and refunded states.
- Given another patient's code, when I request it through my endpoints, then I receive `403 FORBIDDEN`.

**US-P4 — Read my medical history**

As a patient, I want to see the visit notes and prescriptions from my past appointments, so that I understand my care and can share it with another doctor.

- Given I open my records, when data loads, then I see past visits grouped by appointment with doctor, date, diagnosis, note, and prescriptions.
- Given I request another patient's records, when the request is sent, then I receive `403 FORBIDDEN`.
- Given I have no past visits, when records load, then I see an Arabic empty state.

### 2.3 Doctor

**US-D1 — Access the doctor workspace**

As a doctor, I want an account created by the admin and a guarded workspace, so that only I can reach my assigned patients.

- Given an admin created my doctor account, when I log in, then I am redirected to `/doctor/appointments`.
- Given I am not a doctor, when I open a doctor route or endpoint, then I receive `401` or `403`.

**US-D2 — Manage my availability (admin-managed time off)**

As an admin, I want to record doctor time off, so that blocked dates do not generate bookable slots.

- Given a doctor has time off covering a day/range, when slots are generated, then no slots inside that range are offered.
- Given confirmed appointments conflict with a new time-off range, when I save it, then the API refuses with `409`.

**US-D3 — See my day**

As a doctor, I want to see today's and upcoming appointments assigned to me, so that I can prepare for each patient.

- Given I open the doctor desk, when data loads, then I see only appointments whose `doctor` is me, with check-in and payment badges.
- Given none are assigned, when data loads, then I see an Arabic empty state.

**US-D3 — Open a patient file**

As a doctor, I want to open a patient's history before or during a visit, so that I have context from earlier appointments.

- Given the patient has or had an appointment with me, when I open their file, then I see past appointments, visit notes, and prescriptions in date order.
- Given the patient was never assigned to me, when I request their file, then I receive `404 NOT_FOUND`.
- Given the history is empty, when it loads, then I see an Arabic empty state.

**US-D4 — Record a visit**

As a doctor, I want to write a visit note for a checked-in patient, so that the next visit has an accurate record.

- Given the appointment is mine and `checkedInAt` is set, when I save symptoms, diagnosis, and notes, then a `Visit` is created with me as author and audit timestamps.
- Given the appointment is not checked in or not mine, when I save, then I receive `422` or `403` with an Arabic message.
- Given I need to correct my own note, when I edit it, then only the authoring doctor can change it and `updatedAt` changes.

**US-D5 — Issue a prescription**

As a doctor, I want to add a prescription to a visit, so that the patient can read the medication plan in their history.

- Given I own the visit, when I add medication, dose, frequency, duration, and optional notes, then the prescription is attached to that visit and visible to the patient.
- Given I do not own the visit, when I add a prescription, then I receive `403 FORBIDDEN`.
- Given I omit a required medication field, when I submit, then I see an inline Arabic field error.

### 2.4 Employee

**US-E1 — See arrivals**

As a front-desk employee, I want to see today's and upcoming appointments, so that I can run the reception queue.

- Given I open the employee desk, when data loads, then I see appointments with check-in and payment badges and no clinical note text.

**US-E2 — Verify and check in**

As a front-desk employee, I want to find a patient by code + mobile and check them in, so that the doctor knows they arrived.

- Given the code and mobile match, when I check in, then `checkedInAt` and `checkedInBy` are recorded even if payment is still pending.
- Given a wrong code or mobile, when I check in, then both return the same Arabic not-found response.
- Given the appointment is cancelled, when I check in, then I receive `422 CANCEL_WINDOW_PASSED`-style rejection with an Arabic message.

**US-E3 — Record cash at the fixed fee**

As a front-desk employee, I want to record cash payment at the doctor's current fee, so that no amount can be invented at the desk.

- Given an appointment and its doctor's `consultationFee`, when I record cash, then a `Payment` is created as paid with exactly that fee and the appointment badge updates.
- Given the form is rendered, when I look for an amount input, then none exists; the fee is read-only.
- Given I try to start checkout, refund online, change a fee, manage doctors, cancel an appointment, or open clinical notes, when the request is sent, then I receive `403 FORBIDDEN`.

**US-E4 — Inherit admin powers**

As an admin, I want all employee actions to work with my account, so that I can cover the front desk without a second login.

- Given I hold the admin role, when I call any employee endpoint, then `requireEmployee` passes.

### 2.5 Admin

**US-AD1 — Build the public catalogue**

As an admin, I want to create and edit doctors, set fees, replace weekly schedules, and soft-delete doctors, so that guests can book an accurate catalogue.

- Given I create a doctor with a schedule, when I finish, then the doctor appears in public search and a guest can book one of their generated slots immediately.
- Given a doctor has future confirmed appointments, when I delete them, then I receive `409 HAS_FUTURE_APPOINTMENTS`.
- Given an invalid schedule, when I save, then I get field-level Arabic errors for time order, 30-minute boundaries, and duplicate weekdays.

**US-AD2 — Create doctor accounts**

As an admin, I want to create a doctor account from the doctor form, so that the doctor can log in without self-registration.

- Given I enter a name, email, and temporary password, when I save, then a `doctor` user is created and linked to the doctor profile.
- Given I edit an existing seeded doctor, when I link an account, then the same doctor profile gains a login without changing its schedule.
- Given a non-admin tries to create a doctor account, when the request is sent, then I receive `403 FORBIDDEN`.

**US-AD3 — Set doctor photos**

As an admin, I want to set an optional image for a doctor, so that the clinic can show a real photo when one exists.

- Given I provide a reference from the external image database, when the doctor card renders, then the image loads through `GET /api/doctors/:id/image`.
- Given I leave it empty, when the doctor card renders, then `client/public/images/doctor-default.svg` is shown.
- Given I remove the image or the external record is missing, when the card renders, then it falls back to the seeded default and never shows a broken image.
- Given the reference host is not the approved external image database, when I save, then I receive `400 VALIDATION_ERROR` with an Arabic message.

**US-AD4 — Oversee appointments and payments**

As an admin, I want to list and cancel all appointments and correct recorded payment amounts, so that I can resolve exceptions.

- Given I filter appointments, when results load, then I see check-in, payment, and refund state across all patients.
- Given I cancel a paid online appointment, when I confirm, then a Stripe refund starts and the badge shows `refund_pending` until a signed webhook marks it `refunded`.
- Given I correct a cash amount, when I save, then the `Payment` record keeps audit fields and the employee cannot do the same.

**US-AD5 — Stay out of clinical notes**

As an admin, I want the system to prevent me from reading or editing clinical notes, so that clinical responsibility stays with the doctor.

- Given I open an appointment, when I inspect the record, then I see no note text or prescriptions and no clinical edit action.
- Given I call a doctor clinical endpoint, when the request is sent, then I receive `403 FORBIDDEN`.

## 3. Role permission matrix

| Capability | Guest | Patient | Doctor | Employee | Admin |
|---|---|---|---|---|---|
| Search doctors and slots | Yes | Yes | No | No | No |
| Book an appointment | Yes | Yes | No | No | No |
| Look up by code + mobile | Yes | No | No | No | No |
| View own appointments | No | Yes | No | No | No |
| View own clinical history | No | Read | No | No | No |
| View assigned appointments | No | No | Yes | No | No |
| View assigned patient history | No | No | Yes | No | No |
| Write visit notes / prescriptions | No | No | Yes | No | No |
| Check in and record cash | No | No | No | Yes | Yes |
| Start online checkout | Own booking | Own booking | No | No | No |
| Refund / correct payments | No | No | No | No | Yes |
| Manage doctors, fees, schedules, photos, accounts | No | No | No | No | Yes |
| Cancel own appointment | Yes, within window | Yes, within window | No | No | Any, no window |

## 4. Technical contract (traceability appendix)

### 4.1 Public discovery

| ID | Requirement | Acceptance |
|---|---|---|
| FR-P1 | Expose `GET /api/metadata` returning the seeded specialty list as `{id, nameAr}` pairs, and `GET /api/clinic` returning the clinic name, address, phone, and opening hours. | Empty database returns an empty specialty array; the clinic object is always returned. |
| FR-P2 | Expose `GET /api/doctors` with filters `specialtyId` and `maxFee`, sort (`earliest` default, `fee`), `page` (default 1), `pageSize` (default 10, max 20). Each item includes `bioAr`, `servicesAr`, `languagesAr`, and the single clinic name/address. | Only `isActive: true` doctors are returned; each item includes `nextAvailableSlot` and `imageUrl` (the proxy path `/api/doctors/:id/image`) or `null`; with `earliest`, doctors whose slot is `null` sort last. |
| FR-P3 | Expose `GET /api/doctors/:id` with the full DTO plus `weeklySchedule`, `consultationFee`, and `imageUrl` (null or the proxy path). | Unknown or malformed id returns `404 NOT_FOUND`. |
| FR-P4 | Expose `GET /api/doctors/:id/slots` for the 7-day horizon. | Slots are UTC ISO strings grouped by Cairo date label; days with no slots are omitted. |
| FR-P5 | Search results show a count, active filter chips, sort control, pagination, and doctor cards. | Query parameters drive state so results pages are shareable. |
| FR-P6 | Expose `GET /api/doctors/:id/image` that fetches the doctor's image from the approved external image database and streams it with a cacheable content type. | Unknown doctor or missing image returns `404 NOT_FOUND`; only the configured `DOCTOR_IMAGE_BASE_URL` host is fetched; the browser never calls the external host directly. |

### 4.2 Booking and guest management

| ID | Requirement | Acceptance |
|---|---|---|
| FR-B1 | `POST /api/appointments` accepts `{doctorId, startsAt, patientName, patientPhone, paymentMethod}` (`cash` or `online`) with or without an auth cookie. | `startsAt` must be an exact generated future slot inside the horizon; success is `201 {appointment, canCancel}` with `status: "confirmed"` and `paymentStatus: "pending"`. |
| FR-B2 | Each appointment has a unique 8-character code from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, generated with `crypto.randomBytes`. | Codes are unique and never reused. |
| FR-B3 | Double booking is prevented by a unique partial index on `{doctor, startsAt}` for `status: "confirmed"`. | Two concurrent requests for the same slot produce exactly one success; the loser receives `409 SLOT_TAKEN`. A pre-check alone is insufficient. |
| FR-B4 | `GET /api/appointments/lookup?code=&phone=` returns `{appointment}`. | A wrong code and a wrong phone both return the same `404 NOT_FOUND` so codes cannot be probed. The response includes `canCancel`, check-in status, and payment status. |
| FR-B5 | `POST /api/appointments/cancel` accepts `{code, phone}`. | Returns `200 {appointment}` with `status: "cancelled"`; the slot becomes available again. |
| FR-B6 | The confirmation page shows the code, copy button, patient details, doctor, date/time, clinic, payment method, payment status badge, check-in badge, cancellation control when `canCancel` is true, and a reminder to keep the code. | Guest can complete the booking flow without an account. |
| FR-B7 | On `SLOT_TAKEN`, the client shows an inline Arabic alert, refreshes slots, and clears the selection. | Confirm button stays disabled until a new slot is chosen. |

### 4.3 Cancellation, reschedule, and no-show

| ID | Requirement | Acceptance |
|---|---|---|
| FR-C1 | For guest and patient cancellation, `startsAt - now >= 3 hours`. | Below the threshold returns `422 CANCEL_WINDOW_PASSED`; exactly 3 hours is allowed. |
| FR-C2 | Cancellation records `cancelledAt` and `cancelledBy` (`guest`, `patient`, `employee`, `admin`, or `system`). | Admin cancellation ignores the 3-hour rule; the checkout timeout uses `system`; employee endpoints cannot cancel. |
| FR-C3 | The UI hides or disables cancel when `canCancel` is false and explains why. | Confirmation dialog used before cancelling. |
| FR-C4 | An online appointment whose checkout is not completed within 15 minutes is auto-cancelled by the system. | `cancelledBy: "system"`; the slot becomes available again. |
| FR-C5 | Reschedule is same-doctor only, keeps the same booking code, requires the same 3-hour window, is blocked after check-in, and moves the appointment to an available slot (no payment/money movement). | Guest, patient, employee desk, and admin can reschedule through their respective endpoints; invalid/late/conflicting requests return typed errors. |
| FR-C6 | No-show is manual (employee/admin only). Marking no-show frees the slot and blocks later check-in; it does not trigger a refund. | Status becomes `no_show` and the appointment appears in history/reports/filters. |

### 4.4 Accounts and roles

| ID | Requirement | Acceptance |
|---|---|---|
| FR-A1 | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. | JWT is stored in an httpOnly `sameSite=lax` cookie named `token`, valid 7 days; user DTO is `{id, name, email, role}` with role `patient`, `doctor`, `employee`, or `admin`. |
| FR-A2 | Per-IP rate limits: login 10 per 15 minutes; registration 20 per hour; guest booking 30 per 15 minutes; guest lookup 20 per 15 minutes; guest cancel 10 per 15 minutes; online checkout 10 per 15 minutes. | Further attempts return `429 RATE_LIMITED` with the Arabic message. `TRUST_PROXY` is optional and off by default, so limits key on the socket address unless a proxy is configured. |
| FR-A3 | A logged-in patient can book; the appointment stores `user` and prefills the patient name in the UI. | Guest bookings are never linked to an account later in v1. |
| FR-A4 | `GET /api/me/appointments` returns `{upcoming, past}`; `POST /api/me/appointments/:code/cancel` is owner-only. | Upcoming ascending, past descending; another patient's code returns `403 FORBIDDEN`. |
| FR-A5 | Login/register pages show inline validation and map server error fields to the correct inputs. | Successful login redirects admin to `/admin/doctors`, employee to `/employee/appointments`, doctor to `/doctor/appointments`, patient to the previous page. |
| FR-A6 | Registration always creates a `patient`. Employee and admin accounts are seeded from environment variables; doctor accounts are created by an admin. | No UI route can self-register an employee, doctor, or admin. |
| FR-A7 | Middleware: `optionalAuth`, `requireAuth`, `requirePatient`, `requireDoctor`, `requireEmployee`, `requireAdmin`. | Admin passes `requireEmployee`; admin does not pass `requireDoctor` for clinical writes. |

### 4.5 Employee front desk

| ID | Requirement | Acceptance |
|---|---|---|
| FR-E0 | `POST /api/employee/appointments` accepts `{doctorId, startsAt, patientName, patientPhone, paymentMethod}` and books the slot for a patient at the desk. | The appointment stores the employee id in `bookedBy`; the employee queue and the admin appointments list return `bookedByName`. Invalid slot, name, or phone returns `400 VALIDATION_ERROR`; a taken slot returns `409 SLOT_TAKEN`. |
| FR-E1 | `GET /api/employee/appointments` returns today's and upcoming appointments with check-in, payment status, and `bookedByName`. | Accessible to `employee` and `admin`; other roles receive `401` or `403`. |
| FR-E2 | `POST /api/employee/appointments/:code/check-in` accepts `{code, phone}` and sets `checkedInAt` and `checkedInBy`. | Check-in is allowed while payment is still `pending`; a wrong code or phone returns the same `404 NOT_FOUND`; cancelled appointments cannot be checked in. |
| FR-E3 | `POST /api/employee/appointments/:code/payment` records an offline cash payment at the doctor's current `consultationFee`. | Creates `Payment {method: "cash", status: "paid", amount: fee, recordedBy: employee}` and mirrors `appointment.paymentStatus = "paid"`. No editable amount field is accepted in v1. |
| FR-E4 | Employees may view online payment status but cannot start checkout, charge a card, or trigger an online refund. | Employee-only roles receive `403 FORBIDDEN` on checkout and refund operations. |
| FR-E5 | `/employee/appointments` lets an employee find a patient by code + mobile, check them in, and record cash payment. | The page shows the fixed fee and read-only payment badges; no amount input is rendered. |
| FR-E6 | An admin may perform every employee action. | Admin token passes all `requireEmployee` guards. |

### 4.6 Payments

| ID | Requirement | Acceptance |
|---|---|---|
| FR-Y1 | The patient chooses `cash` or `online` during booking. | Offline bookings show "pay at the clinic"; online bookings start Stripe hosted checkout immediately after the appointment is created. |
| FR-Y2 | `POST /api/payments/checkout {appointmentId}` creates a Stripe hosted checkout session and returns its URL. | Only the appointment owner or a guest with the booking code may start it; `cash` appointments receive `409 INVALID_PAYMENT_METHOD`. |
| FR-Y3 | `POST /api/payments/webhook` is the only path that marks an online payment `paid`. | The Stripe signature is verified with `STRIPE_WEBHOOK_SECRET`; an invalid signature returns `400 INVALID_SIGNATURE`. |
| FR-Y4 | Payment data lives in its own `Payment` collection and is mirrored as `paymentStatus` on `Appointment`. | Status values are `pending`, `paid`, `refund_pending`, `refunded`, `failed`. |
| FR-Y5 | Cancelling an appointment with a paid online payment calls Stripe to refund it. | `status` becomes `refund_pending` immediately and `refunded` after the signed refund webhook. |
| FR-Y6 | Cancelling an appointment with a paid cash payment records a cash refund at the fixed fee. | Employee or admin records it; `status: "refunded"` with no gateway call. |
| FR-Y7 | An admin may correct a recorded payment amount through the admin API. | Doctor `consultationFee` changes are also admin-only; employee recording always uses the current fee. |
| FR-Y8 | The confirmation page and `/my-appointments` show read-only check-in and payment status badges. | Online badges reflect gateway status; cash badges reflect what the employee recorded. |

### 4.7 Admin

| ID | Requirement | Acceptance |
|---|---|---|
| FR-AD1 | Admin endpoints: list doctors (including inactive), create, edit, replace schedule, soft-delete, list appointments with filters, cancel any appointment. | Non-admin receives `401` or `403`; role comes from the verified token. |
| FR-AD2 | Doctor deletion is a soft delete (`isActive: false`). | `409 HAS_FUTURE_APPOINTMENTS` if future confirmed appointments exist. |
| FR-AD3 | Schedule replacement accepts only entries with `startTime < endTime`, 30-minute boundaries, one entry per weekday (`0 = Sunday`). | Invalid schedules return `400 VALIDATION_ERROR` with a field map. |
| FR-AD4 | The admin UI provides a doctors table, doctor form with weekly schedule editor, fee, photo, and account fields, and appointments table with filters and cancel. | An admin can add a doctor with a schedule and a guest can book that doctor immediately. |
| FR-AD5 | The admin UI can view payments, correct a recorded cash amount, and cancel with refund. | All mutations are guarded and audit fields are retained. |
| FR-AD6 | `POST /api/admin/doctors/:id/account` creates or links a `doctor` user with `{email, password}`. | Only admin; the doctor profile is unchanged apart from its `user` link. |
| FR-AD7 | Doctor `imageReference` is optional and mutable only by admin; `imageUrl` is the computed proxy path returned to the client. | Only references resolving under `DOCTOR_IMAGE_BASE_URL` are accepted; the external host is never exposed to the browser. |

### 4.8 Clinical records

| ID | Requirement | Acceptance |
|---|---|---|
| FR-CL1 | Doctor accounts are created only through `FR-AD6`; registration never creates a doctor. | A `doctor` role user is linked to exactly one `Doctor` profile. |
| FR-CL2 | `GET /api/doctor/appointments` returns `{today, upcoming}` for the authenticated doctor only. | Other roles receive `401` or `403`; badge fields match the employee view for the same appointment. |
| FR-CL3 | `GET /api/doctor/patients/:patientId/history` returns `{appointments, visits, prescriptions}` for patients who have or had an appointment with that doctor. | A patient never assigned to the doctor returns `404 NOT_FOUND`; empty history returns empty arrays. |
| FR-CL4 | `POST /api/doctor/appointments/:code/visits` accepts `{symptomsAr, diagnosisAr, notesAr}` and creates a `Visit` linked to appointment, patient, doctor, and author. | The appointment must belong to the doctor and have `checkedInAt`; otherwise `422 NOT_CHECKED_IN` or `403 FORBIDDEN`. |
| FR-CL5 | `PATCH /api/doctor/visits/:visitId` updates `symptomsAr`, `diagnosisAr`, or `notesAr` only for the authoring doctor. | Another doctor receives `403 FORBIDDEN`; `createdBy` stays unchanged and `updatedAt` changes. |
| FR-CL6 | `POST /api/doctor/visits/:visitId/prescriptions` accepts `{medicationAr, doseAr, frequencyAr, durationDays, notesAr}` and attaches it to the visit. | Only the doctor who owns the visit may add; missing required fields return `400 VALIDATION_ERROR` with a field map. |
| FR-CL7 | `GET /api/me/records` returns the patient's own past visits and prescriptions in descending date order. | Other patients' data is never returned; `passwordHash` and clinical author identifiers are not exposed beyond what the UI needs. |
| FR-CL8 | Clinical data is isolated by role: doctor only for assigned patients, patient only for self, admin and employee receive `403 FORBIDDEN`. | Visit and prescription records carry `createdAt`, `updatedAt`, `createdBy`, and `updatedBy`. |

### 4.9 Data and seed

| ID | Requirement | Acceptance |
|---|---|---|
| FR-D1 | All collections carry `createdAt` and `updatedAt`. | Enforced by Mongoose timestamps. |
| FR-D2 | Models: `User`, `Specialty`, `Doctor`, `Appointment`, `Payment`, `Visit`, `Prescription` with the fields and indexes in [architecture.md](architecture.md#8-data-model-06). Clinic name, address, phone, and hours live in `server/src/content/clinic.ts`, not in `Doctor`. | `passwordHash` is never returned by any API response. |
| FR-D3 | `npm run seed` is idempotent: clears/recreates specialties, doctors, appointments, payments, admin, and employee. Running it twice yields the same dataset. | Doctor accounts are not seeded; admin creates them. |
| FR-D4 | Seed data: specialties عيون، باطنة، جلدية، أطفال، أسنان; 6 doctors (two in أطفال and one in each other specialty), each with a bio, services, and languages. | Searching أطفال returns two doctors; at least one doctor has no schedule today; guest appointments are marked with the booking employee; a few confirmed sample appointments exist. |
| FR-D5 | Admin credentials come from `ADMIN_EMAIL`/`ADMIN_PASSWORD` and employee credentials from `EMPLOYEE_EMAIL`/`EMPLOYEE_PASSWORD`; bcrypt cost is at least 10. | Neither account can register through the UI. |
| FR-D6 | Stripe keys come from `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `server/.env`. | Test-mode keys only; no key is committed to the repository. |
| FR-D7 | A local default doctor image is committed at `client/public/images/doctor-default.svg`. | It is served locally with no external request and used whenever `imageUrl` is empty or the external image is unavailable. |
| FR-D8 | `DOCTOR_IMAGE_BASE_URL` in `server/.env` configures the approved external image database host. | No image credential is committed; missing or unreachable external images fall back to the local seeded SVG. |

### 4.10 Frontend pages

| Route | Page | Requirement |
|---|---|---|
| `/` | Home | Inline hand-written SVG hero, search card fed by `/api/metadata`, popular specialties, suggested doctors. |
| `/doctors` | Results | Filters, sort chips, pagination, query-param state. |
| `/doctors/:id` | Doctor + booking | Doctor card with photo or default, 7 day chips, time chips, patient form, cash/online choice, summary, confirm button last. |
| `/booking/:code` | Confirmation | See FR-B6; online payments show checkout status and link. |
| `/lookup` | Guest lookup/cancel | Code + mobile form with confirmation dialog. |
| `/login`, `/register` | Auth | See FR-A5; doctor redirect to `/doctor/appointments`. |
| `/my-appointments` | My appointments | Upcoming/past split, cancel only when `canCancel`, check-in and payment badges. |
| `/my-records` | My records | Read-only visit history and prescriptions, empty and error states. |
| `/doctor/appointments` | Doctor desk | Today's and upcoming assigned appointments, patient links, check-in and payment badges. |
| `/doctor/patients/:patientId` | Patient file | Past appointments, visit notes, prescription list, visit form, prescription form. |
| `/employee/appointments` | Employee desk | Today's list, code + mobile lookup, check-in, cash recording, status badges; no clinical data. |
| `/admin` → `/admin/doctors` | Admin | Redirect and guarded admin area. |
| `/admin/doctors/new`, `/admin/doctors/:id/edit` | Doctor form | Weekly schedule editor, consultation fee, optional image, doctor account creation/link. |
| `/admin/appointments` | Admin appointments | Filters, admin cancel, payment view, amount correction. |

## 5. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-S1 | Security | Passwords hashed with bcrypt cost ≥ 10; `passwordHash` never returned or logged. |
| NFR-S2 | Security | `helmet`, `cookie-parser`, CORS restricted to `CLIENT_ORIGIN` with credentials, and rate limiting on login, registration, guest booking, guest lookup, guest cancel, and online checkout. |
| NFR-S3 | Security | Every body, query, and parameter is validated on the server even when the client validates. |
| NFR-S4 | Security | Guest lookup and cancellation return identical 404 responses for wrong code and wrong phone. |
| NFR-S5 | Security | Stripe webhooks verify the raw-body signature with `STRIPE_WEBHOOK_SECRET`; keys live only in `server/.env`, test mode only, no live charges. |
| NFR-S6 | Security | Every employee and admin endpoint checks the role from the verified token; admin includes employee permissions. |
| NFR-S7 | Security | Clinical endpoints require `requireDoctor` and verify the appointment/patient is assigned to that doctor; admin and employee are rejected. |
| NFR-R1 | Reliability | Booking correctness relies on the database unique partial index; cancelled appointments free their slot. |
| NFR-R2 | Reliability | Every data-driven view implements four states: loading, error, empty, success. Server-unreachable errors show an Arabic fallback message. |
| NFR-R3 | Reliability | Online payment status changes only through verified webhooks; `Payment.status` and `Appointment.paymentStatus` are updated in the same operation. |
| NFR-R4 | Reliability | Webhook handling is idempotent by Stripe event id; failed refunds remain visible and can be retried by an admin. |
| NFR-R5 | Reliability | Visit and prescription changes keep `createdBy`, `updatedBy`, and timestamp audit fields; only the authoring doctor edits a visit note. |
| NFR-P1 | Performance | Public read endpoints respond within 500 ms on local hardware with a warm database; slot generation is pure and computed on request. |
| NFR-U1 | Usability | Bootstrap 5 RTL build only, `<html lang="ar" dir="rtl">`, logical CSS properties, Cairo font from `@fontsource/cairo`, no external font CDNs; doctor images only through the approved server proxy. |
| NFR-U2 | Usability | Mobile-first: no horizontal scroll at 390px, touch targets at least 44px, chips never clip text. |
| NFR-U3 | Usability | All user-facing strings live in `client/src/content/ar.ts` or `server/src/content/ar.ts`; Western digits everywhere. |
| NFR-U4 | Usability | Payment and check-in badges use Arabic labels, Western digits, and `EGP`; unpaid state is explained in Arabic. |
| NFR-U5 | Usability | Doctor images render at a fixed aspect ratio through `/api/doctors/:id/image` with the seeded local SVG as fallback; no broken-image icon or direct third-party request is ever shown. |
| NFR-T1 | Testability | Vitest in both apps; Supertest + mongodb-memory-server on the server; every endpoint has at least one success and one failure test. |
| NFR-T2 | Testability | Dedicated tests for double booking, the 3-hour rule, slot generation, phone validation, auth guards, and the client booking flow. |
| NFR-T3 | Testability | Dedicated tests for checkout creation, webhook signature verification and idempotency, online refund flow, 15-minute expiry, fixed cash fee, and employee role guards. |
| NFR-T4 | Testability | Dedicated tests for doctor isolation, visit-requires-check-in, prescription ownership, patient record isolation, and doctor-account creation guards. |
| NFR-M1 | Maintainability | TypeScript strict, no `any`; server layers routes → controllers → services → models; controllers never touch Mongoose directly. |
| NFR-M2 | Maintainability | Named exports, small single-purpose modules, English identifiers and commit messages, no inline code comments. |
| NFR-D1 | Deployment | Node 20 Alpine Dockerfiles with cached dependency layer; `docker-compose.yml` runs server on 4000 and client on 5173; no database container. |
| NFR-D2 | Deployment | Both `.env.example` files stay current; secrets are never committed. |
| NFR-D3 | Deployment | The Stripe npm SDK is an explicitly approved exception to the package allowlist in [AGENTS.md](AGENTS.md). |

## 6. Constraints and exclusions

Allowed technologies and packages are listed in [AGENTS.md](AGENTS.md); the Stripe npm SDK is the single approved exception. Anything else requires owner approval.

Out of scope for v1: password recovery, email verification, SMS, real/live payment charges, payment providers other than Stripe test mode, employee self-registration, doctor self-registration, ratings and patient reviews, doctor photo upload by patients, unapproved external image hosts, managing specialties from the UI, multiple branches, linking old guest bookings to a new account, clinical access for employees or admins, vitals, lab/imaging requests, referrals, deployment, and multiple languages.

## 7. Status mapping

| Area | Status |
|---|---|
| Server: models, validation, slots, seed, public reads | Implemented |
| Server: auth, doctor accounts, appointments, employee desk, Stripe test payments and refunds, clinical API, admin API | Implemented |
| Server: single clinic source and `GET /api/clinic` | Implemented |
| Client: public pages, accounts, appointments, employee desk, doctor workspace, patient records, admin UI | Implemented |
| Single-clinic update: no areas, no ratings, doctor bio/services/languages, employee `bookedBy` | Implemented on `feat/single-clinic` |
