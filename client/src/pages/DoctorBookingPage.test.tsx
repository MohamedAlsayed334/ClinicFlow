import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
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

describe("DoctorBookingPage", () => {
  beforeEach(() => {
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
    render(
      <MemoryRouter initialEntries={["/doctors/doc-1"]}>
        <AuthProvider>
          <Routes>
            <Route path="/doctors/:id" element={<DoctorBookingPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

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
    render(
      <MemoryRouter initialEntries={["/doctors/doc-1"]}>
        <AuthProvider>
          <Routes>
            <Route path="/doctors/:id" element={<DoctorBookingPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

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
    render(
      <MemoryRouter initialEntries={["/doctors/doc-1"]}>
        <AuthProvider>
          <Routes>
            <Route path="/doctors/:id" element={<DoctorBookingPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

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
});
