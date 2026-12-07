import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Appointment } from "../api/types";
import { ar } from "../content/ar";
import {
  BOOKING_STORAGE_MAX_AGE_MS,
  readStoredAppointment,
  saveStoredAppointment,
} from "../utils/bookingStorage";
import BookingConfirmationPage from "./BookingConfirmationPage";

const SAMPLE_APPOINTMENT: Appointment = {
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
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("BookingConfirmationPage", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores appointments with savedAt without status or canCancel and ignores entries older than 30 minutes", () => {
    const now = 1_700_000_000_000;
    saveStoredAppointment(SAMPLE_APPOINTMENT, now);

    const raw = JSON.parse(
      sessionStorage.getItem("clinicflow_booking_AB12CD34") ?? "{}",
    ) as { savedAt: number; appointment: Record<string, unknown> };

    expect(raw.savedAt).toBe(now);
    expect(raw.appointment.status).toBeUndefined();
    expect(raw.appointment.canCancel).toBeUndefined();

    expect(
      readStoredAppointment("AB12CD34", now + BOOKING_STORAGE_MAX_AGE_MS),
    ).not.toBeNull();
    expect(
      readStoredAppointment("AB12CD34", now + BOOKING_STORAGE_MAX_AGE_MS + 1),
    ).toBeNull();
    expect(sessionStorage.getItem("clinicflow_booking_AB12CD34")).toBeNull();
  });

  it("refreshes on mount via lookup and computes cancel button from fresh response instead of stored state", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({
        appointment: {
          ...SAMPLE_APPOINTMENT,
          patientName: "أحمد محمد المحدث",
          canCancel: false,
        },
      }),
    );

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/booking/AB12CD34",
            state: {
              appointment: {
                ...SAMPLE_APPOINTMENT,
                canCancel: true,
              },
            },
          },
        ]}
      >
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", {
        name: ar.confirmation.confirmedTitle,
      }),
    ).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        "/appointments/lookup?code=AB12CD34&phone=01012345678",
      ),
      expect.any(Object),
    );
    expect(screen.getByText(/أحمد محمد المحدث/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: ar.confirmation.cancelButton }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(ar.confirmation.cannotCancelHint),
    ).toBeInTheDocument();
  });

  it("shows the not-found message when the lookup refresh returns 404", async () => {
    saveStoredAppointment(SAMPLE_APPOINTMENT);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({ error: { code: "NOT_FOUND", message: "غير موجود" } }, 404),
    );

    render(
      <MemoryRouter initialEntries={["/booking/AB12CD34"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(ar.lookup.notFoundMessage),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem("clinicflow_booking_AB12CD34")).toBeNull();
  });

  it("shows stored data with a retry button on network error and removes sessionStorage entry on cancel", async () => {
    saveStoredAppointment(SAMPLE_APPOINTMENT);
    let lookupCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/appointments/lookup")) {
        lookupCalls += 1;
        if (lookupCalls === 1) {
          return Promise.reject(new TypeError("Failed to fetch"));
        }
        return Promise.resolve(
          jsonResponse({ appointment: SAMPLE_APPOINTMENT }),
        );
      }
      if (url.endsWith("/appointments/cancel")) {
        return Promise.resolve(
          jsonResponse({
            appointment: {
              ...SAMPLE_APPOINTMENT,
              status: "cancelled",
              canCancel: false,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(
      <MemoryRouter initialEntries={["/booking/AB12CD34"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(ar.errors.network)).toBeInTheDocument();
    expect(screen.getByText("AB12CD34")).toBeInTheDocument();
    expect(screen.getByText(/أحمد محمد/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: ar.confirmation.cancelButton }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: ar.common.retry }));

    const cancelBtn = await screen.findByRole("button", {
      name: ar.confirmation.cancelButton,
    });
    fireEvent.click(cancelBtn);
    fireEvent.click(
      screen.getByRole("button", { name: ar.confirmation.cancelConfirmYes }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(ar.confirmation.cancelSuccessMessage),
      ).toBeInTheDocument();
    });
    expect(sessionStorage.getItem("clinicflow_booking_AB12CD34")).toBeNull();
  });

  it("shows fallback with lookup link when neither router state nor sessionStorage exists", () => {
    render(
      <MemoryRouter initialEntries={["/booking/MISSING1"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "تفاصيل الحجز غير متوفرة حالياً" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "الاستعلام عن الحجز" }),
    ).toHaveAttribute("href", "/lookup?code=MISSING1");
  });
});
