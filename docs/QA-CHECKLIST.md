# QA checklist (manual)

Run against a seeded database (`npm run seed` in `server/`), with the API on port 4000 and the client on port 5173. Tick a box only after you have seen the result yourself. Phone numbers must match `01[0125]` followed by 8 digits.

Test data:

- Admin: `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`.
- Front desk: `EMPLOYEE_EMAIL` / `EMPLOYEE_PASSWORD` from `server/.env`.
- Doctor: create one from the admin doctor form (email plus temporary password) and link it to a seeded doctor such as د. مريم أحمد.
- Patient: register a fresh account, or book as a guest.
- Bookable example: any seeded doctor with free slots, for example د. مريم أحمد.

## 1. Guest booking

- [ ] Home: choose أطفال and مدينة نصر, then run the search. The results page lists pediatric doctors with the filters sidebar on the right.
- [ ] Open a doctor and choose a day and a time. The chosen day and time look selected, and the confirm button stays disabled until a time is chosen.
- [ ] Confirm with an empty name and a bad phone (`123`). Inline errors appear next to each field and no request is sent.
- [ ] Confirm with a valid name and phone (Arabic-Indic digits are accepted). The confirmation page shows an 8-character code, name, phone, doctor, date, time, clinic name, and address.
- [ ] The copy button copies the code, and the note about keeping the code is visible.

## 2. Logged-in booking

- [ ] Register a new patient. You are redirected and the header shows your name.
- [ ] On a doctor page the name field is prefilled from the account.
- [ ] Book a slot. It appears under حجوزاتي → القادمة.
- [ ] Reload the browser: you are still logged in.

## 3. Double-booking race (two browser tabs)

- [ ] Open the same doctor in tab A and tab B, select the same time in both, and fill valid details.
- [ ] Confirm in tab A: success.
- [ ] Confirm in tab B: the inline alert "الموعد ده اتحجز قبل لحظات، اختر موعد تاني" appears, the selection is cleared, and the taken time is gone from the list.
- [ ] Pick another time in tab B and confirm: success.

## 4. Cancellation boundaries

- [ ] Book a slot more than 3 hours away. Cancel it from the confirmation page or حجوزاتي and confirm the dialog. The status becomes ملغي and the slot is bookable again.
- [ ] Find a booking that starts less than 3 hours from now (a seeded one or a near slot). The cancel button is hidden or disabled with the explanation text.
- [ ] If the cancel request still goes out (for example an old page is left open), the 3-hour message is shown and nothing changes.

## 5. Guest lookup parity

- [ ] `/lookup` with the right code and phone shows the booking and a cancel button when cancellation is still allowed.
- [ ] Right code, wrong phone: the same "no matching booking" message appears as for a wrong code.
- [ ] Empty code or invalid phone: inline field errors, no request.
- [ ] Guest cancel from the lookup page works and shows the success message.

## 6. Register and login errors

- [ ] Register with a short name, a bad email, or a password under 8 characters: inline errors.
- [ ] Register with a mismatched password confirmation: inline error.
- [ ] Register with an existing email: the email field shows the "email taken" error.
- [ ] Login with a wrong password: the invalid-credentials alert appears.
- [ ] Log in 10+ times with a wrong password: the rate-limit message appears.
- [ ] Login as admin lands on `/admin/doctors`, employee on `/employee/appointments`, doctor on `/doctor/appointments`, patient on the previous page.

## 7. Employee desk

- [ ] Log in as the front-desk employee. The page shows today's appointments and the code plus mobile lookup.
- [ ] Look up a booking by code and by mobile. Wrong combinations show the same not-found message.
- [ ] Check in a confirmed patient. The row shows the checked-in state without exposing symptoms, diagnosis, or notes anywhere on the page.
- [ ] Record cash for that visit. There is no amount input: the payment uses the doctor's fixed fee and the row shows the paid badge with that fee.
- [ ] Try to record cash twice for the same appointment: the second attempt is refused with a clear message.

## 8. Doctor workspace

- [ ] Log in as the doctor and open `/doctor/appointments`. Only appointments assigned to that doctor appear, split into today and upcoming.
- [ ] Open a patient file from a checked-in appointment. The queue itself shows no symptoms, diagnosis, or notes.
- [ ] On a not-yet-checked-in appointment the visit form explains that the front desk must check the patient in first.
- [ ] Record a visit with symptoms, diagnosis, and notes. The visit appears in the patient history.
- [ ] Try to save a visit with a missing required field: inline errors, nothing saved.
- [ ] Add a prescription for that visit. It appears in the patient history.
- [ ] Log in as a second doctor (or as the patient): the first doctor's visit form is not editable and the patient file is not reachable for a patient that is not theirs.

## 9. Patient records

- [ ] A patient sees their own visit history and prescriptions, read-only.
- [ ] Empty history shows the empty state, not a blank area.
- [ ] Another patient's records are never visible through the UI or by changing the URL.

## 10. Admin: doctors, schedule, account

- [ ] Log in as admin. You land on `/admin/doctors` and the header shows لوحة التحكم.
- [ ] Add a doctor with all fields and a schedule (for example Sunday to Thursday, 10:00 to 16:00). The success message shows and the doctor appears in the table with a schedule summary.
- [ ] Save with no working day: a schedule error is shown and nothing is saved.
- [ ] Set an end time equal to or earlier than the start time, or two overlapping ranges: a per-day error is shown.
- [ ] Create a doctor with an email and temporary password. The table shows the account badge, and that account can log in and lands on the doctor workspace.
- [ ] Reuse an email that is already taken: the email field shows the error and the doctor form keeps its values.
- [ ] Edit the doctor's fee and one schedule day, save, and check the new hours and fee on the public doctor page.
- [ ] Book a future appointment for a doctor, then try to deactivate that doctor: the future-appointment message appears and the doctor stays active.
- [ ] Cancel that future appointment from the admin appointments table, then deactivate again: the doctor leaves the public list.

## 11. Admin: appointments and payments

- [ ] `/admin/appointments`: filter by search, doctor, booking status, payment status, and date range, then clear the filters.
- [ ] Cancel a confirmed appointment that is less than 3 hours away. It succeeds (no 3-hour restriction for admin) and is labelled as cancelled by admin.
- [ ] The cancelled slot is bookable again on the public page.
- [ ] No clinical text is visible in the admin table.
- [ ] Record a cash payment from the employee desk, then open الدفعات for that appointment as admin and correct the amount. The panel shows the previous and the new amount after saving.
- [ ] Refund a paid online appointment. A refund that fails can be retried from the same panel, and the payment status shows the refund state.

## 12. Online checkout, webhook, and 15-minute expiry

Requires test-mode `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` plus `stripe listen --forward-to localhost:4000/api/payments/webhook`.

- [ ] Book with الدفع أونلاين. You are redirected to Stripe hosted checkout.
- [ ] Pay with `4242 4242 4242 4242`, any future expiry, and any CVC. The confirmation page shows the paid state after the webhook arrives.
- [ ] Cancel checkout instead of paying: the booking stays unpaid and its slot is released after 15 minutes.
- [ ] Start a checkout and wait 15 minutes without paying: the appointment expires and the slot becomes bookable again.
- [ ] Send a webhook with a wrong signature (for example `curl` with a bogus `Stripe-Signature`): the request is refused and no payment is recorded.
- [ ] Replay the same webhook event: it is idempotent and does not duplicate the payment.

## 13. Route guards

- [ ] Guest: `/my-appointments` redirects to `/login`, and after login you return to `/my-appointments`.
- [ ] Guest: `/admin/doctors`, `/employee/appointments`, and `/doctor/appointments` redirect to `/login`.
- [ ] Patient: admin, employee, and doctor routes show the not-authorized message; `/my-appointments` works.
- [ ] Employee: doctor and admin routes are not authorized.
- [ ] Doctor: admin and employee routes are not authorized.
- [ ] Admin: `/admin` redirects to `/admin/doctors`; `حجوزاتي` is not part of the admin menu.
- [ ] Logged in: `/login` and `/register` redirect away.
- [ ] Unknown URL shows the not-found page.

## 14. States and server unreachable

- [ ] Every data view has loading, error, empty, and success states: home search, results, doctor page, confirmation, lookup, my appointments, my records, employee desk, doctor workspace, admin doctors, admin appointments.
- [ ] Make an admin request fail on the server (for example stop MongoDB) and reload an admin page: an Arabic error appears and there is a way to retry.
- [ ] Stop the API and reload the results page: the "cannot reach the server" message and a retry button appear.
- [ ] Start the API and press retry: results load.
- [ ] With the API stopped, try a guest lookup and a login: the message appears with a retry button.

## 15. Doctor image fallback

- [ ] With `DOCTOR_IMAGE_BASE_URL` unset or pointing at an unreachable host, doctor cards and the admin table show the local SVG fallback, not a broken image.
- [ ] With a valid image host and a doctor that has an image reference, the proxied image loads without the browser contacting the external host directly.

## 16. Mobile and RTL at 390px, 768px, and 1280px

- [ ] No horizontal scroll on any page at 390px: home, results, doctor, confirmation, lookup, login, register, my appointments, my records, employee desk, doctor workspace, admin doctors, admin appointments.
- [ ] The header collapses to a menu button; the menu opens and every link and the user menu are reachable by tap.
- [ ] Search card fields stack and the search button is full width.
- [ ] Day and time chips wrap; no chip text is clipped.
- [ ] Doctor cards stay readable and the slot button is full width.
- [ ] Booking form, summary, and the confirm button are in the right order and fully visible.
- [ ] Admin and employee tables scroll horizontally inside their own card; the page itself does not scroll sideways.
- [ ] The schedule editor rows stay usable at 390px and times can be changed.
- [ ] Buttons, chips, and inputs are at least 44px tall.
- [ ] Text is right-aligned, the logo and first content are on the right, and the filters sidebar is on the right on desktop.
- [ ] Numbers appear as Western digits (0-9) and times are shown in Cairo time.
- [ ] Dark mode and light mode both keep readable contrast on every page.
