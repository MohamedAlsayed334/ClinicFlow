import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AppointmentDto } from "../api/types";
import { redirectToExternal } from "../utils/navigation";
import MyAppointmentsPage from "./MyAppointmentsPage";

vi.mock("../utils/navigation", () => ({
  redirectToExternal: vi.fn(),
}));

const UPCOMING_CASH: AppointmentDto = {
  id: "appt-upcoming-cash",
  code: "CASH1234",
  doctor: {
    id: "doc-1",
    nameAr: "د. كريم حسن",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  },
  patientName: "منى علي",
  patientPhone: "01012345678",
  startsAt: "2026-12-20T10:00:00.000Z",
  endsAt: "2026-12-20T10:30:00.000Z",
  status: "confirmed",
  paymentMethod: "cash",
  paymentStatus: "pending",
  checkedInAt: null,
  checkedInBy: null,
  canCancel: true,
  cancelledAt: null,
  cancelledBy: null,
};

const UPCOMING_ONLINE_LATER: AppointmentDto = {
  ...UPCOMING_CASH,
  id: "appt-upcoming-online",
  code: "ONLN5678",
  doctor: {
    id: "doc-2",
    nameAr: "د. مريم أحمد",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  },
  startsAt: "2026-12-22T08:00:00.000Z",
  endsAt: "2026-12-22T08:30:00.000Z",
  paymentMethod: "online",
  paymentStatus: "paid",
  checkedInAt: "2026-12-22T07:55:00.000Z",
  checkedInBy: "employee-1",
};

const PAST_REFUND_PENDING: AppointmentDto = {
  ...UPCOMING_CASH,
  id: "appt-past-refund-pending",
  code: "RFND1111",
  doctor: {
    id: "doc-3",
    nameAr: "د. سلمى فؤاد",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  },
  startsAt: "2026-11-10T09:00:00.000Z",
  endsAt: "2026-11-10T09:30:00.000Z",
  status: "cancelled",
  paymentMethod: "online",
  paymentStatus: "refund_pending",
  canCancel: false,
  cancelledAt: "2026-11-09T09:00:00.000Z",
  cancelledBy: "patient",
};

const PAST_REFUNDED: AppointmentDto = {
  ...PAST_REFUND_PENDING,
  id: "appt-past-refunded",
  code: "RFND2222",
  startsAt: "2026-11-01T09:00:00.000Z",
  endsAt: "2026-11-01T09:30:00.000Z",
  paymentStatus: "refunded",
};

const PAST_INSIDE_CANCEL_WINDOW: AppointmentDto = {
  ...UPCOMING_CASH,
  id: "appt-past-window",
  code: "WIND3333",
  startsAt: "2026-11-20T09:00:00.000Z",
  endsAt: "2026-11-20T09:30:00.000Z",
  canCancel: false,
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/my-appointments"]}>
      <MyAppointmentsPage />
    </MemoryRouter>,
  );
}

function cardHeadings(sectionName: string): string[] {
  const region = screen.getByRole("region", { name: sectionName });
  return within(region)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent ?? "");
}

describe("MyAppointmentsPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(redirectToExternal).mockReset();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("sorts upcoming ascending and past descending while showing cash, online, refund and check-in badges", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        upcoming: [UPCOMING_ONLINE_LATER, UPCOMING_CASH],
        past: [PAST_REFUNDED, PAST_INSIDE_CANCEL_WINDOW, PAST_REFUND_PENDING],
      }),
    ) as typeof fetch;

    renderPage();

    expect(
      (await screen.findAllByText(/١٢ شارع مكرم عبيد/)).length,
    ).toBeGreaterThan(0);

    expect(cardHeadings("المواعيد القادمة")).toEqual([
      "د. كريم حسن",
      "د. مريم أحمد",
    ]);
    expect(cardHeadings("المواعيد السابقة")).toEqual([
      "د. كريم حسن",
      "د. سلمى فؤاد",
      "د. سلمى فؤاد",
    ]);

    expect(
      screen.getAllByText(/الدفع نقداً في العيادة — معلق/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/الدفع الإلكتروني — مدفوع/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/الدفع الإلكتروني — قيد الاسترداد/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/الدفع الإلكتروني — تم الاسترداد/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("تسجيل الحضور: تم تسجيل الحضور"),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/لم يتم تسجيل الحضور/).length).toBeGreaterThan(
      0,
    );
  });

  it("shows the Arabic cancel-window explanation instead of a cancel button", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        upcoming: [],
        past: [PAST_INSIDE_CANCEL_WINDOW],
      }),
    ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByText(
        "لا يمكن إلغاء الحجز قبل موعد الكشف بأقل من 3 ساعات.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "إلغاء الحجز" }),
    ).not.toBeInTheDocument();
  });

  it("cancels an eligible appointment and moves it into the past section", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/me/appointments/")) {
        return Promise.resolve(
          jsonResponse({
            appointment: {
              ...UPCOMING_CASH,
              status: "cancelled",
              canCancel: false,
              cancelledAt: "2026-12-06T09:00:00.000Z",
              cancelledBy: "patient",
            },
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({ upcoming: [UPCOMING_CASH], past: [] }),
      );
    }) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "د. كريم حسن" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إلغاء الحجز" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء الحجز" }));

    await waitFor(() => {
      expect(screen.getByText("تم إلغاء هذا الحجز")).toBeInTheDocument();
    });

    expect(
      screen.getByRole("region", { name: "المواعيد السابقة" }),
    ).toBeInTheDocument();
    expect(
      requestedUrls.some((url) =>
        url.endsWith("/me/appointments/CASH1234/cancel"),
      ),
    ).toBe(true);
  });

  it("starts an online checkout and redirects to the hosted payment page", async () => {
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
      return Promise.resolve(
        jsonResponse({
          upcoming: [
            {
              ...UPCOMING_ONLINE_LATER,
              paymentStatus: "pending",
              checkedInAt: null,
              checkedInBy: null,
            },
          ],
          past: [],
        }),
      );
    }) as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "إتمام الدفع الإلكتروني" }),
    );

    await waitFor(() => {
      expect(redirectToExternal).toHaveBeenCalledWith(
        "https://checkout.stripe.test/session",
      );
    });
    expect(checkoutBodies).toHaveLength(1);
    expect(JSON.parse(checkoutBodies[0])).toEqual({
      appointmentId: "appt-upcoming-online",
      code: "ONLN5678",
    });
  });

  it("renders an empty state when the patient has no appointments", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ upcoming: [], past: [] }),
      ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "لا توجد لديك مواعيد بعد" }),
    ).toBeInTheDocument();
  });

  it("shows an error state and retries the request", async () => {
    let attempt = 0;
    globalThis.fetch = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "SERVER_ERROR", message: "خطأ مؤقت" } },
            500,
          ),
        );
      }
      return Promise.resolve(
        jsonResponse({ upcoming: [UPCOMING_CASH], past: [] }),
      );
    }) as typeof fetch;

    renderPage();

    expect(await screen.findByText("تعذر تحميل مواعيدك")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));

    expect(
      await screen.findByRole("heading", { name: "د. كريم حسن" }),
    ).toBeInTheDocument();
  });
});
