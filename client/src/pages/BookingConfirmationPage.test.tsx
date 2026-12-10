import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { AppointmentDto } from "../api/types";
import { redirectToExternal } from "../utils/navigation";
import BookingConfirmationPage from "./BookingConfirmationPage";

vi.mock("../utils/navigation", () => ({
  redirectToExternal: vi.fn(),
}));

const SAMPLE_APPOINTMENT: AppointmentDto = {
  id: "appt-1",
  code: "K7M9P2X4",
  doctor: {
    id: "doc-1",
    nameAr: "د. مريم أحمد",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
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
    vi.mocked(redirectToExternal).mockReset();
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
    expect(
      screen.getByText(/عيادة طبّي — ١٢ شارع مكرم عبيد، مدينة نصر/),
    ).toBeInTheDocument();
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

  it("shows an explicit success state when returning from hosted checkout", () => {
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/booking/K7M9P2X4",
            search: "?checkout=success",
            state: {
              appointment: {
                ...SAMPLE_APPOINTMENT,
                paymentMethod: "online",
                paymentStatus: "paid",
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

    expect(screen.getByText("تم استلام الدفع")).toBeInTheDocument();
    expect(
      screen.getByText(/سيتم تأكيد حالة الدفع تلقائياً/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "إتمام الدفع الإلكتروني" }),
    ).not.toBeInTheDocument();
  });

  it("shows an explicit cancel state and restarts checkout for a pending online payment", async () => {
    const checkoutBodies: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/payments/checkout")) {
        if (typeof init?.body === "string") {
          checkoutBodies.push(init.body);
        }
        return Promise.resolve(
          jsonResponse({
            url: "https://checkout.stripe.test/session",
            sessionId: "cs_test_1",
            paymentId: "payment-1",
          }),
        );
      }
      return Promise.resolve(jsonResponse({ appointment: SAMPLE_APPOINTMENT }));
    }) as typeof fetch;

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/booking/K7M9P2X4",
            search: "?checkout=cancel",
            state: {
              appointment: {
                ...SAMPLE_APPOINTMENT,
                paymentMethod: "online",
                paymentStatus: "pending",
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

    expect(screen.getByText("لم يكتمل الدفع")).toBeInTheDocument();
    expect(screen.getByText(/لم يتم خصم أي مبلغ/)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "إتمام الدفع الإلكتروني" }),
    );

    await waitFor(() => {
      expect(redirectToExternal).toHaveBeenCalledWith(
        "https://checkout.stripe.test/session",
      );
    });
    expect(checkoutBodies).toHaveLength(1);
    expect(JSON.parse(checkoutBodies[0])).toEqual({
      appointmentId: "appt-1",
      code: "K7M9P2X4",
    });
  });
});
