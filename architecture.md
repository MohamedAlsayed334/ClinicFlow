# ClinicFlow Architecture

This document describes **how** ClinicFlow is built. Product behaviour is in [requirements.md](requirements.md); build gates are in [PHASES.md](PHASES.md). Numbered PlantUML sources are kept in [`docs/diagrams/`](docs/diagrams/), with rendered SVG and PNG files in [`docs/diagrams/rendered/`](docs/diagrams/rendered/). Every diagram is repeated below so the document can be read without opening an image.

## 1. Diagram index

| # | Diagram | Source | Rendered |
|---|---|---|---|
| 01 | Appointment state machine | `docs/diagrams/01-appointment-state.puml` | [SVG](docs/diagrams/rendered/01-appointment-state.svg) · [PNG](docs/diagrams/rendered/01-appointment-state.png) |
| 02 | Domain class diagram | `docs/diagrams/02-class-diagram.puml` | [SVG](docs/diagrams/rendered/02-class-diagram.svg) · [PNG](docs/diagrams/rendered/02-class-diagram.png) |
| 03 | System context | `docs/diagrams/03-system-context.puml` | [SVG](docs/diagrams/rendered/03-system-context.svg) · [PNG](docs/diagrams/rendered/03-system-context.png) |
| 04 | Container architecture | `docs/diagrams/04-container-architecture.puml` | [SVG](docs/diagrams/rendered/04-container-architecture.svg) · [PNG](docs/diagrams/rendered/04-container-architecture.png) |
| 05 | Server components | `docs/diagrams/05-server-components.puml` | [SVG](docs/diagrams/rendered/05-server-components.svg) · [PNG](docs/diagrams/rendered/05-server-components.png) |
| 06 | Database ER | `docs/diagrams/06-database-er.puml` | [SVG](docs/diagrams/rendered/06-database-er.svg) · [PNG](docs/diagrams/rendered/06-database-er.png) |
| 07 | Booking and payment choice | `docs/diagrams/07-guest-booking-sequence.puml` | [SVG](docs/diagrams/rendered/07-guest-booking-sequence.svg) · [PNG](docs/diagrams/rendered/07-guest-booking-sequence.png) |
| 08 | Cancellation and refund | `docs/diagrams/08-cancellation-sequence.puml` | [SVG](docs/diagrams/rendered/08-cancellation-sequence.svg) · [PNG](docs/diagrams/rendered/08-cancellation-sequence.png) |
| 09 | Slot generation | `docs/diagrams/09-slot-generation-activity.puml` | [SVG](docs/diagrams/rendered/09-slot-generation-activity.svg) · [PNG](docs/diagrams/rendered/09-slot-generation-activity.png) |
| 10 | Employee check-in and cash | `docs/diagrams/10-employee-checkin-payment-sequence.puml` | [SVG](docs/diagrams/rendered/10-employee-checkin-payment-sequence.svg) · [PNG](docs/diagrams/rendered/10-employee-checkin-payment-sequence.png) |

Regenerate the images after changing a `.puml` source. The public PlantUML renderer is used; only diagram text is sent, never credentials.

## 2. Appointment state machine (01)

```plantuml
@startuml 01-appointment-state
title 01 - Appointment State Machine

state "Reserved / Confirmed" as confirmed
state "Checked in" as checked_in
state "Cancelled" as cancelled

[*] --> confirmed : POST /api/appointments\nslot reserved for 15 minutes

confirmed --> confirmed : online checkout started\npayment status pending
confirmed --> checked_in : employee check-in\npayment may still be unpaid
checked_in --> checked_in : cash recorded by employee\nor Stripe webhook marks paid
confirmed --> cancelled : guest / patient / admin cancel
checked_in --> cancelled : admin cancel
confirmed --> cancelled : checkout not completed\nwithin 15 minutes

cancelled --> [*]

note right of confirmed
  Unique partial index on {doctor, startsAt}
  keeps the slot reserved while status is confirmed.
end note

note right of cancelled
  The slot becomes available again.
  Paid online payments are refunded through Stripe.
  Paid cash refunds are recorded by an admin.
end note

@enduml
```

A booking creates a `confirmed` appointment immediately so the unique partial index can reserve the slot. Payment is a separate concern: `pending` while the patient has not paid, `paid` after a cash recording or a verified Stripe webhook, and `refund_pending`/`refunded` after cancellation of a paid appointment. Check-in does not require payment; it records that the patient arrived.

## 3. Domain class diagram (02)

```plantuml
@startuml 02-class-diagram
title 02 - Domain Class Diagram
skinparam classAttributeIconSize 0

enum Role {
  PATIENT
  EMPLOYEE
  ADMIN
}

enum PaymentStatus {
  pending
  paid
  refund_pending
  refunded
  failed
}

enum PaymentMethod {
  cash
  online
}

class User {
  +id: ObjectId
  +name: string
  +email: string
  +passwordHash: string
  +role: Role
  +createdAt: Date
  +updatedAt: Date
}

class Specialty {
  +id: ObjectId
  +nameAr: string
  +createdAt: Date
  +updatedAt: Date
}

class Area {
  +id: ObjectId
  +nameAr: string
  +createdAt: Date
  +updatedAt: Date
}

class ScheduleEntry {
  +dayOfWeek: int
  +startTime: string
  +endTime: string
}

class Doctor {
  +id: ObjectId
  +nameAr: string
  +titleAr: string
  +specialtyId: ObjectId
  +areaId: ObjectId
  +yearsOfExperience: number
  +rating: number
  +reviewCount: number
  +consultationFee: number
  +clinicName: string
  +clinicAddress: string
  +weeklySchedule: ScheduleEntry[]
  +isActive: boolean
}

class Appointment {
  +id: ObjectId
  +code: string
  +doctorId: ObjectId
  +userId: ObjectId or null
  +patientName: string
  +patientPhone: string
  +startsAt: Date UTC
  +endsAt: Date UTC
  +status: confirmed or cancelled
  +checkedInAt: Date or null
  +checkedInBy: ObjectId or null
  +paymentStatus: PaymentStatus
  +canCancel: boolean
  +cancelledAt: Date or null
  +cancelledBy: string or null
}

class Payment {
  +id: ObjectId
  +appointmentId: ObjectId
  +method: PaymentMethod
  +status: PaymentStatus
  +amount: number
  +currency: string
  +stripeSessionId: string or null
  +stripePaymentIntentId: string or null
  +paidAt: Date or null
  +refundedAt: Date or null
  +recordedBy: ObjectId or null
}

User -- Role
Payment -- PaymentStatus
Payment -- PaymentMethod

Doctor "1" *-- "0..7" ScheduleEntry
Specialty "1" --> "0..*" Doctor : specialty
Area "1" --> "0..*" Doctor : area
User "1" --> "0..*" Appointment : patient
Doctor "1" --> "0..*" Appointment : doctor
Appointment "1" --> "0..*" Payment : settled by
User "1" --> "0..*" Payment : employee records cash

note bottom of Appointment
  Unique partial index on {doctor, startsAt}
  where status = confirmed prevents double booking.
end note

@enduml
```

`User.role` is the single source of permission. `Payment` is a separate collection so gateway identifiers and refund state are not mixed into the appointment document; `Appointment.paymentStatus` mirrors it for cheap list rendering and is always written in the same service operation.

## 4. System context (03)

```plantuml
@startuml 03-system-context
title 03 - System Context

actor "Guest" as Guest
actor "Registered patient" as Patient
actor "Front-desk employee" as Employee
actor "Admin" as Admin

rectangle "ClinicFlow" as System {
  component "React client\nArabic RTL" as Client
  component "Express API" as API
}

database "MongoDB\nlocal dev or Atlas" as DB
cloud "Stripe test mode\nexternal payment gateway" as Stripe

Guest --> Client : browse and book
Patient --> Client : book and manage appointments
Employee --> Client : check-in and record cash
Admin --> Client : doctors, appointments, fees, refunds

Client --> API : JSON /api/* with JWT cookie
API --> DB : Mongoose
API --> Stripe : create checkout and refunds
Stripe --> API : signed webhooks

note right of Stripe
  Test mode only in v1.
  Keys live in server/.env and are never committed.
end note

@enduml
```

Stripe is the only external system. It is used in test mode with keys in `server/.env`. There is no email, SMS, map, or third-party identity provider. MongoDB is the only state store.

## 5. Container architecture (04)

```plantuml
@startuml 04-container-architecture
title 04 - Container Architecture

actor User
actor Employee
actor Admin

node "Browser" {
  component "React 19 + Vite\nBootstrap 5 RTL + Cairo" as SPA
}

node "Application host" {
  component "Express API :4000\nroutes and middleware" as API
  component "Services\nappointments, payments, doctors, slots" as Services
  component "Mongoose models" as Models
}

database "MongoDB" as Mongo
cloud "Stripe test mode" as Stripe

User --> SPA
Employee --> SPA
Admin --> SPA

SPA --> API : fetch /api/*\ncredentials include
API --> Services
Services --> Models
Models --> Mongo
Services --> Stripe : checkout sessions and refunds
Stripe --> API : POST /api/payments/webhook

note right of API
  JWT in httpOnly cookie.
  helmet and CORS restricted to CLIENT_ORIGIN.
end note

@enduml
```

- `client/` is a Vite SPA on port 5173 in development; it owns all Arabic UI strings and RTL presentation.
- `server/` is an Express app on port 4000; all product rules are enforced here.
- `POST /api/payments/checkout` returns a Stripe hosted-checkout URL; Stripe calls `POST /api/payments/webhook` with a signed event.
- `docker-compose.yml` starts both containers from Node 20 Alpine images. No database container is defined because MongoDB is external to the app host.

## 6. Server components (05)

```plantuml
@startuml 05-server-components
title 05 - Server Component Layers

package "server/src" {
  [routes] as Routes
  [middleware-auth-guards] as Middleware
  [controllers] as Controllers
  [services] as Services
  [slotGenerator] as Slots
  [integrations-stripeClient] as StripeClient
  [models] as Models
  [config-env-db] as Config
  [utils-validation] as Validation
  [content-ar] as Arabic
  [errorHandler] as Errors
}

Routes --> Middleware : role checks
Middleware --> Controllers
Controllers --> Services
Services --> Models
Services --> Slots
Services --> StripeClient
Routes --> Errors
Controllers ..> Validation : input checks
Controllers ..> Arabic : messages
Errors ..> Arabic : messages
Config --> Models : connection and environment

note bottom of Services
  Mongoose access lives only in services.
  Controllers stay thin and never touch models directly.
end note

@enduml
```

Dependency direction is one-way: routes → middleware → controllers → services → models. Cross-cutting helpers (validation, Arabic messages, configuration, error handling) are leaves. `integrations/stripeClient` is the only module that talks to Stripe, which keeps gateway failures out of controllers and models.

## 7. Client structure

| Area | Responsibility |
|---|---|
| `src/main.tsx` | Bootstrap RTL, Cairo font, theme CSS, React root |
| `src/App.tsx` | React Router routes; currently only `/` |
| `src/pages/` | Route-level pages; placeholders until Phases 4 and 5 |
| `src/content/ar.ts` | All Arabic UI strings, including payment and check-in badges |
| `src/styles/theme.css` | CSS variables sampled from `design/` screenshots |
| `src/test/setup.ts` | React Testing Library setup |

Phase 3 adds the typed API client, auth context, route guards, layout, and shared components. Phases 4 and 5 fill the patient, employee, and admin pages.

## 8. Data model (06)

```plantuml
@startuml 06-database-er
title 06 - Database ER Diagram

hide circle
skinparam linetype ortho

entity USER {
  *id : ObjectId <<PK>>
  --
  *name : string
  *email : string <<unique>>
  *passwordHash : string
  *role : patient | employee | admin
  createdAt : datetime
  updatedAt : datetime
}

entity SPECIALTY {
  *id : ObjectId <<PK>>
  --
  *nameAr : string <<unique>>
  createdAt : datetime
  updatedAt : datetime
}

entity AREA {
  *id : ObjectId <<PK>>
  --
  *nameAr : string <<unique>>
  createdAt : datetime
  updatedAt : datetime
}

entity DOCTOR {
  *id : ObjectId <<PK>>
  --
  *nameAr : string
  *titleAr : string
  *specialtyId : ObjectId <<FK>>
  *areaId : ObjectId <<FK>>
  yearsOfExperience : number
  rating : number
  reviewCount : number
  *consultationFee : number
  clinicName : string
  clinicAddress : string
  weeklySchedule : array of {dayOfWeek, startTime, endTime}
  isActive : boolean
  createdAt : datetime
  updatedAt : datetime
}

entity APPOINTMENT {
  *id : ObjectId <<PK>>
  --
  *code : string <<unique>>
  *doctorId : ObjectId <<FK>>
  userId : ObjectId <<FK, nullable>>
  *patientName : string
  *patientPhone : string
  *startsAt : datetime UTC
  *endsAt : datetime UTC
  status : confirmed | cancelled
  checkedInAt : datetime
  checkedInBy : ObjectId <<FK, nullable>>
  paymentStatus : pending | paid | refund_pending | refunded | failed
  canCancel : boolean
  cancelledAt : datetime
  cancelledBy : guest | patient | employee | admin | system
  createdAt : datetime
  updatedAt : datetime
}

entity PAYMENT {
  *id : ObjectId <<PK>>
  --
  *appointmentId : ObjectId <<FK>>
  *method : cash | online
  *status : pending | paid | refund_pending | refunded | failed
  *amount : number
  *currency : EGP
  stripeSessionId : string
  stripePaymentIntentId : string
  paidAt : datetime
  refundedAt : datetime
  recordedBy : ObjectId <<FK, nullable>>
  createdAt : datetime
  updatedAt : datetime
}

SPECIALTY ||--o{ DOCTOR : specialty
AREA ||--o{ DOCTOR : area
DOCTOR ||--o{ APPOINTMENT : doctor
USER |o--o{ APPOINTMENT : patient
APPOINTMENT ||--o{ PAYMENT : settled by
USER |o--o{ PAYMENT : cash recorded by

note right of APPOINTMENT
  Unique partial index on {doctor: 1, startsAt: 1}
  where status = "confirmed" is the source of truth
  for double-booking prevention and slot reservation.
end note

note bottom of PAYMENT
  Online payments are confirmed only by signed
  Stripe webhooks. Cash payments are recorded by
  an employee at the doctor's consultationFee.
end note

@enduml
```

| Collection | Key constraints |
|---|---|
| `users` | Unique `email`; `role` is `patient`, `employee`, or `admin`; `passwordHash` never serialized |
| `specialties`, `areas` | Unique `nameAr`; fixed seeded lists |
| `doctors` | References specialty and area; `weeklySchedule` entries are `{dayOfWeek, startTime, endTime}`; `consultationFee` is admin-owned |
| `appointments` | Unique `code`; unique partial index `{doctor: 1, startsAt: 1}` where `status: "confirmed"`; nullable `user`, `checkedInAt`, `checkedInBy`; mirrored `paymentStatus` |
| `payments` | References appointment and optional recording user; `method`, `status`, `amount`, `currency: "EGP"`, Stripe session/payment-intent ids, `paidAt`, `refundedAt` |

Model-level enforcement of one schedule entry per day, `startTime < endTime`, and 30-minute boundaries is scheduled for Phase 2; the slot generator currently skips malformed entries. A reserved appointment with `paymentStatus: "pending"` still blocks its slot until checkout succeeds, cancellation, or the 15-minute timeout.

## 9. Key flows

### 9.1 Booking and payment choice (07)

```plantuml
@startuml 07-guest-booking-sequence
title 07 - Booking and Payment Choice

actor Guest
participant "React client" as UI
participant "GET /api/doctors/:id/slots" as Slots
participant "POST /api/appointments" as Book
participant "POST /api/payments/checkout" as Checkout
database "MongoDB" as DB
participant "Stripe test mode" as Stripe
participant "POST /api/payments/webhook" as Webhook

Guest -> UI : open doctor page
UI -> Slots : GET slots
Slots -> DB : doctor and confirmed appointments
DB --> Slots
Slots --> UI : UTC slots grouped by Cairo day

Guest -> UI : pick day and time, enter name and phone,\nchoose offline or online payment
UI -> Book : {doctorId, startsAt, patientName, patientPhone, paymentMethod}
Book -> DB : insert confirmed appointment\npaymentStatus pending

alt slot already taken
  DB --> Book : E11000 duplicate key
  Book --> UI : 409 SLOT_TAKEN
  UI -> Slots : refresh slots
  UI -> UI : clear selection, show Arabic alert
else reservation created
  DB --> Book : appointment with code and canCancel
  Book --> UI : 201 {appointment}

  alt online payment
    UI -> Checkout : POST {appointmentId}
    Checkout -> Stripe : create hosted checkout session
    Stripe --> Checkout : session URL
    Checkout --> UI : redirect URL
    UI -> Stripe : patient pays in test mode
    Stripe -> Webhook : signed payment event
    Webhook -> DB : payment paid, appointment.paymentStatus paid
    Stripe --> UI : return to /booking/:code
  else offline payment
    UI -> UI : show "pay at the clinic" message\npayment stays pending
  end
end

note over Book, DB
  If checkout is not completed within 15 minutes,
  the appointment is auto-cancelled and the slot is released.
end note

@enduml
```

`SLOT_TAKEN` is translated from the Mongo duplicate-key error, not from a pre-check. Online checkout starts only after the appointment exists, so the slot is already reserved when the patient leaves the site. The 15-minute timeout is a system cancellation with `cancelledBy: "system"`.

### 9.2 Cancellation and refund (08)

```plantuml
@startuml 08-cancellation-sequence
title 08 - Lookup, Cancellation, and Refund

actor Guest
participant "React client" as UI
participant "GET /api/appointments/lookup" as Lookup
participant "POST /api/appointments/cancel" as Cancel
database "MongoDB" as DB
participant "Stripe test mode" as Stripe
participant "POST /api/payments/webhook" as Webhook

Guest -> UI : enter booking code and mobile
UI -> Lookup : GET ?code=&phone=
Lookup -> DB : find by code, verify phone

alt code or phone wrong
  DB --> Lookup : no match
  Lookup --> UI : 404 NOT_FOUND (identical for both)
else match
  DB --> Lookup : appointment, canCancel, paymentStatus
  Lookup --> UI : {appointment}
  Guest -> UI : confirm cancellation
  UI -> Cancel : POST {code, phone}

  alt less than 3 hours before start
    Cancel --> UI : 422 CANCEL_WINDOW_PASSED
  else allowed
    Cancel -> DB : status confirmed to cancelled
    opt payment paid online
      Cancel -> Stripe : create refund
      Stripe --> Cancel : refund accepted
      Cancel -> DB : payment.status refund_pending
      Stripe -> Webhook : signed refund event
      Webhook -> DB : payment.status refunded
    end
    opt payment paid cash
      Cancel -> DB : cash refund recorded later by admin
    end
    DB --> Cancel : updated appointment
    Cancel --> UI : 200 {appointment}
  end
end

@enduml
```

Guest and patient cancellation obey the 3-hour rule; admin cancellation does not. A paid online payment triggers a Stripe refund and moves to `refund_pending`, then to `refunded` after the signed refund webhook. Cash refunds are recorded manually at the fixed fee. The slot is released as soon as the appointment is cancelled.

### 9.3 Slot generation (09)

```plantuml
@startuml 09-slot-generation-activity
title 09 - Slot Generation

start
:Read Cairo "today" plus the next 6 days;

while (more Cairo dates?)
  :Find weeklySchedule entry for the weekday;
  if (no entry?) then (yes)
    :No slots that day;
  else (no)
    :Split [startTime, endTime) into 30-minute slots;
    :Drop slots at or before now;
    :Drop slots held by confirmed appointments;
  endif
endwhile

:Group remaining slots by Cairo date label;
:nextAvailableSlot = first remaining slot or null;
stop

@enduml
```

Slots are derived, never stored. `getNextAvailableSlot` is the first remaining slot across the horizon or `null`. Cairo dates are converted to UTC ISO strings for the API, and days with no slots are omitted.

### 9.4 Employee check-in and cash (10)

```plantuml
@startuml 10-employee-checkin-payment-sequence
title 10 - Employee Check-in and Cash Payment

actor Employee
participant "React client\n/employee/appointments" as UI
participant "GET /api/employee/appointments" as List
participant "POST /api/employee/appointments/:code/check-in" as CheckIn
participant "POST /api/employee/appointments/:code/payment" as Pay
database "MongoDB" as DB

Employee -> UI : open today's appointments
UI -> List : GET appointments
List -> DB : today and upcoming appointments
DB --> List
List --> UI : list with check-in and payment badges

Employee -> UI : find patient by booking code and mobile
UI -> UI : show appointment and consultation fee

Employee -> UI : confirm check-in
UI -> CheckIn : POST {code, phone}
CheckIn -> DB : set checkedInAt and checkedInBy
DB --> CheckIn
CheckIn --> UI : appointment, payment may still be pending

alt patient pays cash at the desk
  Employee -> UI : click "record cash payment"
  UI -> Pay : POST {code, phone}
  Pay -> DB : read doctor.consultationFee
  DB --> Pay : fixed fee
  Pay -> DB : Payment{cash, paid, amount: fee, recordedBy: employee}
  DB --> Pay
  Pay --> UI : appointment.paymentStatus paid
else patient pays online
  UI -> UI : show online checkout link\nfrom the confirmation page
end

note over UI, DB
  Employees cannot change the fee, charge a card, or refund.
  The patient sees read-only check-in and payment badges
  on /booking/:code and /my-appointments.
end note

@enduml
```

The employee finds a patient by code + mobile, checks them in even when unpaid, and records cash at the doctor's current `consultationFee`. No amount field is exposed to the employee. Employees can view online payment status but cannot start checkout, charge a card, or trigger a Stripe refund. The patient later sees read-only badges on `/booking/:code` and `/my-appointments`.

## 10. Cross-cutting design decisions

| Concern | Decision |
|---|---|
| Time | Luxon with `Africa/Cairo` for logic; UTC `Date` values in MongoDB; ISO UTC strings in API responses |
| Errors | Single shape `{ error: { code, message, fields? } }`; English codes, Arabic messages, `fields` only for validation |
| Auth and roles | JWT in httpOnly `sameSite=lax` cookie; role read from the verified token, never client input; admin includes employee permissions |
| Validation | Shared rules in `server/src/utils/validation.ts`; client mirror added in Phase 3 with identical tests |
| Payments | Stripe npm SDK (approved exception), test mode only, hosted checkout, signed webhooks, idempotent by event id; no gateway logic in controllers |
| Arabic text | Centralized per app; no inline user-facing strings in components or handlers |
| Testing | Vitest + Supertest + mongodb-memory-server on the server; React Testing Library on the client; no test touches Atlas or live Stripe |
| Configuration | `.env.example` files are authoritative for variable names; secrets are never committed |

## 11. Current implementation status

| Layer | State on `main` |
|---|---|
| Server scaffold, health endpoint, error handler, env/db config | Implemented in Phase 0 |
| Models, validation helpers, Luxon slot generator, seed, public read endpoints | Implemented in Phase 1 |
| Auth, appointments, employee endpoints, Stripe payments/refunds, admin API | Planned in Phase 2 |
| Client foundation and all pages | Only Phase 0 placeholder exists; planned in Phases 3–5 |
| QA checklist and Docker end-to-end verification | Planned in Phase 6 |

Known gaps to resolve later: `design/` screenshots are not in the repository (Phase 3 prerequisite); the health endpoint has no failure test (Phase 6 coverage); schedule validators are not yet encoded in the `Doctor` model (Phase 2); Stripe keys are not present in this environment, so gateway tests must run with Stripe test fixtures (Phase 2).
