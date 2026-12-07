# QA checklist (manual)

Run against a seeded database (`npm run seed` in `server/`), with the server on port 4000 and the client on port 5173. Tick each box only after you have seen the result yourself. Phone numbers must match `01[0125]` followed by 8 digits.

Test data: admin = `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`. Use any seeded doctor with free slots, for example د. مريم أحمد.

## 1. Guest booking

- [ ] Home: choose أطفال and مدينة نصر, press the search button. Results page shows about 12 doctors with the filters sidebar.
- [ ] Open a doctor, choose a day and a time. The chosen day and time look selected, and the confirm button is enabled only after a time is chosen.
- [ ] Press confirm with an empty name and a bad phone (`123`). Inline errors appear next to each field and no request succeeds.
- [ ] Enter a valid name and phone (Arabic digits are accepted). Confirm. The confirmation page shows an 8-character code, name, phone, doctor, date and time, clinic name and address.
- [ ] The copy button copies the code. The note about keeping the code is visible.

## 2. Logged-in booking

- [ ] Register a new patient. You are redirected and the header shows your name.
- [ ] Open a doctor page: the name field is prefilled from the account.
- [ ] Book a slot. The booking appears under حجوزاتي → upcoming.
- [ ] Reload the browser: you are still logged in.

## 3. Double-booking race (two browser tabs)

- [ ] Open the same doctor in tab A and tab B. Select the same time in both and fill valid details.
- [ ] Confirm in tab A: success.
- [ ] Confirm in tab B: the inline alert "الموعد ده اتحجز قبل لحظات، اختر موعد تاني" appears, the selection is cleared, and the taken time is gone from the list.
- [ ] Pick another time in tab B and confirm: success.

## 4. Cancel before and after the 3-hour limit

- [ ] Book a slot more than 3 hours away. On the confirmation page or in حجوزاتي, cancel it and confirm in the dialog. Status becomes cancelled and the slot is bookable again.
- [ ] Find or create a booking that starts less than 3 hours from now (book a near slot, or use a seeded one). The cancel button is hidden or disabled with the explanation text.
- [ ] If the cancel request is still sent (for example the page was open for a while), the message about the 3-hour limit is shown.

## 5. Guest lookup

- [ ] `/lookup` with the right code and phone shows the booking and a cancel button when allowed.
- [ ] Right code, wrong phone: the same "no matching booking" message is shown as for a wrong code.
- [ ] Empty code or invalid phone: inline field errors, no request.
- [ ] Guest cancel from the lookup page works and shows the success message.

## 6. Register and login errors

- [ ] Register with a short name, bad email, or password under 8 characters: inline errors.
- [ ] Register with mismatched password confirmation: inline error.
- [ ] Register with an email that already exists: the email field shows the "email taken" error.
- [ ] Login with a wrong password: the invalid credentials alert appears.
- [ ] Login 10+ times with a wrong password: the rate-limit message appears.

## 7. Admin: add doctor with schedule

- [ ] Log in as admin. You land on `/admin/doctors`. The header shows لوحة التحكم.
- [ ] Add a doctor with all fields and a schedule (for example Sunday to Thursday, 10:00 to 16:00). Success message shows and the doctor is in the table.
- [ ] As a guest, open that doctor and book a slot immediately.

## 8. Admin: invalid schedule

- [ ] Save a doctor with no working day: an error about the schedule is shown.
- [ ] Set an end time equal to or earlier than the start time: a per-day error is shown and nothing is saved.
- [ ] Edit an existing doctor, change a day, save, and check the new hours on the doctor page.

## 9. Admin: deactivate blocked by a future appointment

- [ ] Book a future appointment for a doctor.
- [ ] As admin, delete that doctor and confirm. The message about future appointments is shown and the doctor stays active.
- [ ] Cancel the future appointment as admin, delete again: the doctor is removed from the public list.

## 10. Admin: cancel

- [ ] `/admin/appointments`: filter by status, doctor, and date. Clear filters.
- [ ] Cancel a confirmed appointment that is less than 3 hours away. It succeeds (no 3-hour restriction for admin) and shows cancelled by admin.
- [ ] The cancelled slot is bookable again on the public page.

## 11. Route guards

- [ ] Guest: `/my-appointments` redirects to `/login`; after login you return to `/my-appointments`.
- [ ] Guest: `/admin/doctors` and `/admin/appointments` redirect to `/login`; after admin login you land on `/admin/doctors`.
- [ ] Patient: `/admin/doctors` shows the not-authorized message.
- [ ] Patient: `/my-appointments` works.
- [ ] Admin: `/admin` redirects to `/admin/doctors`.
- [ ] Logged in: `/login` and `/register` redirect away.
- [ ] Unknown URL shows the not-found page.

## 12. Server unreachable

- [ ] Stop the server. Reload the results page: an Arabic "cannot reach the server" message and a retry button appear.
- [ ] Start the server and press retry: results load.
- [ ] With the server stopped, try a guest lookup and a login: the message appears with a retry button.

## 13. Mobile pass at 390px

Use the browser device toolbar at 390px width, then also check 768px and 1280px.

- [ ] No horizontal scroll on any page (home, results, doctor, confirmation, lookup, login, register, my appointments, admin pages).
- [ ] The header collapses to a menu button; the menu opens and every link and the user menu are reachable.
- [ ] Search card fields stack and the search button is full width.
- [ ] Day and time chips wrap, no chip text is cut off.
- [ ] Doctor cards are readable; the select-slot button is full width.
- [ ] Booking form, summary, and the confirm button are in the correct order and fully visible.
- [ ] Admin tables scroll horizontally inside their own card, the page itself does not scroll sideways.
- [ ] The schedule editor rows are usable and times can be changed.
- [ ] Buttons, chips, and inputs are easy to tap (about 44px high).
- [ ] Text is right-aligned, the logo and first content are on the right, and the filters sidebar is on the right on desktop.
- [ ] Numbers appear as Western digits (0-9).
