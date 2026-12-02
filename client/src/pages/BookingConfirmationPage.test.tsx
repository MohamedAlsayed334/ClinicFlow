import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { AppointmentDto } from "../api/types";
import BookingConfirmationPage from "./BookingConfirmationPage";

const SAMPLE_APPOINTMENT: AppointmentDto = {
  id: "appt-1",
  code: "K7M9P2X4",
  doctor: {
    id: "doc-1",
    nameAr: "د. مريم أحمد",
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد، مدينة نصر",
  },
  patientName: "أحمد محمد",
  patientPhone: "01012345678",
  startsAt: "2026-12-02T08:00:00.000Z",
  endsAt: "2026-12-02T08:30:00.000Z",
  status: "confirmed",
  paymentMethod: "cash",
  paymentStatus: "pending",
  checkedInAt: null,
  checkedInBy: null,
  canCancel: true,
  cancelledAt: null,
  cancelledBy: null,
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("BookingConfirmationPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renders confirmation details, copy code action, badges, keep-code reminder, and cancels with confirmation dialog", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        appointment: {
          ...SAMPLE_APPOINTMENT,
          status: "cancelled",
          canCancel: false,
          cancelledAt: "2026-12-01T10:00:00.000Z",
          cancelledBy: "guest",
        },
      }),
    ) as typeof fetch;

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/booking/K7M9P2X4",
            state: { appointment: SAMPLE_APPOINTMENT },
          },
        ]}
      >
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("K7M9P2X4")).toBeInTheDocument();
    expect(screen.getByText("د. مريم أحمد")).toBeInTheDocument();
    expect(screen.getByText(/عيادة الشفاء/)).toBeInTheDocument();
    expect(
      screen.getByText(/احتفظ برقم الحجز ورقم الهاتف المسجّل/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/الدفع نقداً في العيادة — معلق/),
    ).toBeInTheDocument();
    expect(screen.getByText(/لم يتم تسجيل الحضور/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "نسخ رقم الحجز" }));
    expect(writeTextMock).toHaveBeenCalledWith("K7M9P2X4");
    expect(await screen.findByText("تم النسخ ✓")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إلغاء الحجز" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء الحجز" }));

    await waitFor(() => {
      expect(screen.getByText("تم إلغاء هذا الحجز")).toBeInTheDocument();
    });
  });

  it("asks for phone verification when opened directly without navigation state", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ appointment: SAMPLE_APPOINTMENT }),
      ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/booking/K7M9P2X4"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("أدخل رقم الهاتف لعرض الحجز")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "عرض تفاصيل الحجز" }));

    expect(await screen.findByText("د. مريم أحمد")).toBeInTheDocument();
  });

  it("does not trust a cached appointment without navigation state", () => {
    sessionStorage.setItem(
      "cf_booking_K7M9P2X4",
      JSON.stringify(SAMPLE_APPOINTMENT),
    );

    render(
      <MemoryRouter initialEntries={["/booking/K7M9P2X4"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("أدخل رقم الهاتف لعرض الحجز")).toBeInTheDocument();
    expect(screen.queryByText(SAMPLE_APPOINTMENT.patientName)).toBeNull();
    expect(screen.queryByText(SAMPLE_APPOINTMENT.patientPhone)).toBeNull();
  });
});
