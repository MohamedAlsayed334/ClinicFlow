import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ar } from "../content/ar";
import { AuthProvider } from "../context/AuthProvider";
import DoctorBookingPage from "./DoctorBookingPage";

const DOCTOR_DETAIL = {
  id: "doc-1",
  nameAr: "د. مريم أحمد",
  titleAr: "طبيبة أطفال",
  specialty: { id: "spec-1", nameAr: "أطفال" },
  area: { id: "area-1", nameAr: "مدينة نصر" },
  yearsOfExperience: 8,
  rating: 4.9,
  reviewCount: 120,
  consultationFee: 300,
  clinicName: "عيادة الشفاء",
  clinicAddress: "شارع مكرم عبيد",
  workingHoursLabel: "10:00 - 18:00",
  nextAvailableSlot: "2026-12-06T08:00:00.000Z",
  weeklySchedule: [{ dayOfWeek: 0, startTime: "10:00", endTime: "18:00" }],
};

const SLOTS_PAYLOAD = {
  days: [
    {
      date: "2026-12-06",
      label: "الأحد 6",
      slots: [
        { startsAt: "2026-12-06T08:00:00.000Z" },
        { startsAt: "2026-12-06T08:30:00.000Z" },
      ],
    },
    {
      date: "2026-12-07",
      label: "الإثنين 7",
      slots: [{ startsAt: "2026-12-07T09:00:00.000Z" }],
    },
  ],
};

function renderBookingPage() {
  return render(
    <MemoryRouter initialEntries={["/doctors/doc-1"]}>
      <AuthProvider>
        <Routes>
          <Route path="/doctors/:id" element={<DoctorBookingPage />} />
          <Route path="/booking/:code" element={<div>confirmed-route</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("DoctorBookingPage", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/auth/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: "UNAUTHENTICATED", message: "غير مسجل" },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.endsWith("/doctors/doc-1")) {
        return Promise.resolve(
          new Response(JSON.stringify(DOCTOR_DETAIL), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/doctors/doc-1/slots")) {
        return Promise.resolve(
          new Response(JSON.stringify(SLOTS_PAYLOAD), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/appointments") && init?.method === "POST") {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: {
                code: "SLOT_TAKEN",
                message: "الموعد ده اتحجز قبل لحظات، اختر موعد تاني",
              },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("handles slot selection state and disables confirm until a time is chosen", async () => {
    renderBookingPage();

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "د. مريم أحمد" }),
      ).toBeInTheDocument();
    });

    const confirmButton = screen.getByRole("button", { name: "تأكيد الحجز" });
    expect(confirmButton).toBeDisabled();

    const dayOneChip = screen.getByRole("button", { name: "الأحد 6" });
    expect(dayOneChip).toHaveAttribute("aria-pressed", "true");

    const timeChip = screen.getByRole("button", { name: /10:00/ });
    expect(timeChip).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(timeChip);
    expect(timeChip).toHaveAttribute("aria-pressed", "true");
    expect(confirmButton).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "الإثنين 7" }));
    expect(confirmButton).toBeDisabled();
  });

  it("shows inline validation errors for invalid name and phone", async () => {
    renderBookingPage();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /10:00/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /10:00/ }));

    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), {
      target: { value: "س" },
    });
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), {
      target: { value: "12345" },
    });

    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    expect(
      screen.getByText("الاسم يجب أن يكون بين 3 و 60 حرفاً"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "رقم الموبايل غير صحيح، يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً",
      ),
    ).toBeInTheDocument();
  });

  it("shows inline alert, clears selection, and refetches slots on 409 SLOT_TAKEN", async () => {
    renderBookingPage();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /10:00/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /10:00/ }));
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), {
      target: { value: "أحمد محمد" },
    });
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), {
      target: { value: "01012345678" },
    });

    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    await waitFor(() => {
      expect(
        screen.getByText("الموعد ده اتحجز قبل لحظات، اختر موعد تاني"),
      ).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: "تأكيد الحجز" })).toBeDisabled();
  });

  it("treats 400 fields.startsAt or fields.doctorId like SLOT_TAKEN while keeping patient field errors", async () => {
    let slotFetches = 0;
    let appointmentCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: "UNAUTHENTICATED", message: "غير مسجل" },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.endsWith("/doctors/doc-1")) {
        return Promise.resolve(
          new Response(JSON.stringify(DOCTOR_DETAIL), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/doctors/doc-1/slots")) {
        slotFetches += 1;
        return Promise.resolve(
          new Response(JSON.stringify(SLOTS_PAYLOAD), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/appointments") && init?.method === "POST") {
        appointmentCalls += 1;
        const fields =
          appointmentCalls === 1
            ? {
                startsAt: "الموعد غير صالح",
                patientPhone: "رقم الموبايل مرفوض من الخادم",
              }
            : {
                doctorId: "الطبيب غير متاح",
                patientName: "الاسم مرفوض من الخادم",
              };
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: {
                code: "VALIDATION_ERROR",
                message: "بيانات غير صحيحة",
                fields,
              },
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderBookingPage();

    await screen.findByRole("button", { name: /10:00/ });
    expect(slotFetches).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: /10:00/ }));
    fireEvent.change(screen.getByLabelText(/الاسم بالكامل/), {
      target: { value: "أحمد محمد" },
    });
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), {
      target: { value: "01012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    expect(await screen.findByText(ar.errors.slotTaken)).toBeInTheDocument();
    expect(
      screen.getByText("رقم الموبايل مرفوض من الخادم"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تأكيد الحجز" })).toBeDisabled();
    expect(slotFetches).toBe(2);

    fireEvent.click(screen.getByRole("button", { name: /10:30/ }));
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    expect(
      await screen.findByText("الاسم مرفوض من الخادم"),
    ).toBeInTheDocument();
    expect(screen.getByText(ar.errors.slotTaken)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تأكيد الحجز" })).toBeDisabled();
    expect(slotFetches).toBe(3);
  });

  it("checks me() before submitting when logged in and blocks submission with an inline alert on 401", async () => {
    let meCalls = 0;
    let createCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        meCalls += 1;
        if (meCalls === 1) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                user: {
                  id: "user-1",
                  name: "أحمد محمد",
                  email: "patient@example.com",
                  role: "patient",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: "UNAUTHENTICATED", message: "انتهت الجلسة" },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.endsWith("/doctors/doc-1")) {
        return Promise.resolve(
          new Response(JSON.stringify(DOCTOR_DETAIL), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/doctors/doc-1/slots")) {
        return Promise.resolve(
          new Response(JSON.stringify(SLOTS_PAYLOAD), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.endsWith("/appointments") && init?.method === "POST") {
        createCalls += 1;
        return Promise.resolve(
          new Response(
            JSON.stringify({
              appointment: {
                code: "AB12CD34",
                status: "confirmed",
                startsAt: "2026-12-06T08:00:00.000Z",
                endsAt: "2026-12-06T08:30:00.000Z",
                patientName: "أحمد محمد",
                patientPhone: "01012345678",
                doctor: {
                  id: "doc-1",
                  nameAr: "د. مريم أحمد",
                  titleAr: "طبيبة أطفال",
                  clinicName: "عيادة الشفاء",
                  clinicAddress: "شارع مكرم عبيد",
                  consultationFee: 300,
                },
                canCancel: true,
              },
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    renderBookingPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/الاسم بالكامل/)).toHaveValue("أحمد محمد");
    });

    fireEvent.click(screen.getByRole("button", { name: /10:00/ }));
    fireEvent.change(screen.getByLabelText(/رقم الموبايل/), {
      target: { value: "01012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    expect(
      await screen.findByText(ar.booking.sessionExpiredMessage),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ar.booking.loginAgain }),
    ).toBeInTheDocument();
    expect(createCalls).toBe(0);
    expect(meCalls).toBe(2);

    fireEvent.click(
      screen.getByRole("button", { name: ar.booking.continueAsGuest }),
    );
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحجز" }));

    expect(await screen.findByText("confirmed-route")).toBeInTheDocument();
    expect(createCalls).toBe(1);
  });
});
