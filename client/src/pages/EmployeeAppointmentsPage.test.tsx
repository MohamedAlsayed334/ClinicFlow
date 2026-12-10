import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AppointmentDto, QueueAppointmentDto } from "../api/types";
import EmployeeAppointmentsPage from "./EmployeeAppointmentsPage";

const TODAY_CASH_PENDING: QueueAppointmentDto = {
  id: "emp-1",
  code: "CASH1001",
  patientName: "منى علي",
  patientPhone: "01012345678",
  startsAt: "2026-12-06T12:00:00.000Z",
  endsAt: "2026-12-06T12:30:00.000Z",
  status: "confirmed",
  paymentMethod: "cash",
  paymentStatus: "pending",
  checkedInAt: null,
  checkedInBy: null,
  doctor: {
    id: "doc-1",
    nameAr: "د. كريم حسن",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
    consultationFee: 350,
  },
};

const UPCOMING_ONLINE_PENDING: QueueAppointmentDto = {
  id: "emp-2",
  code: "ONLN2002",
  patientName: "أحمد سامي",
  patientPhone: "01198765432",
  startsAt: "2026-12-10T10:00:00.000Z",
  endsAt: "2026-12-10T10:30:00.000Z",
  status: "confirmed",
  paymentMethod: "online",
  paymentStatus: "pending",
  checkedInAt: null,
  checkedInBy: null,
  doctor: {
    id: "doc-2",
    nameAr: "د. مريم أحمد",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
    consultationFee: 450,
  },
};

const CANCELLED_LOOKUP: AppointmentDto = {
  id: "emp-3",
  code: "CANC3003",
  doctor: {
    id: "doc-1",
    nameAr: "د. كريم حسن",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  },
  patientName: "سارة محمود",
  patientPhone: "01234567890",
  startsAt: "2026-12-07T09:00:00.000Z",
  endsAt: "2026-12-07T09:30:00.000Z",
  status: "cancelled",
  paymentMethod: "cash",
  paymentStatus: "pending",
  checkedInAt: null,
  checkedInBy: null,
  canCancel: false,
  cancelledAt: "2026-12-06T08:00:00.000Z",
  cancelledBy: "patient",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <EmployeeAppointmentsPage />
    </MemoryRouter>,
  );
}

describe("EmployeeAppointmentsPage", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("renders loading, then today and upcoming queues with read-only fee, badges, and no clinical or checkout actions", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        today: [TODAY_CASH_PENDING],
        upcoming: [UPCOMING_ONLINE_PENDING],
      }),
    ) as typeof fetch;

    renderPage();
    expect(
      screen.getByText("جاري تحميل جدول الاستقبال..."),
    ).toBeInTheDocument();

    const todaySection = await screen.findByRole("region", {
      name: /مواعيد اليوم/,
    });
    expect(within(todaySection).getByText("منى علي")).toBeInTheDocument();
    expect(within(todaySection).getByText("350 EGP")).toBeInTheDocument();
    expect(
      within(todaySection).getByText("تسجيل الحضور: لم يتم تسجيل الحضور"),
    ).toBeInTheDocument();
    expect(
      within(todaySection).getByText(
        "حالة الدفع: الدفع نقداً في العيادة — معلق",
      ),
    ).toBeInTheDocument();

    const upcomingSection = screen.getByRole("region", {
      name: /المواعيد القادمة/,
    });
    expect(within(upcomingSection).getByText("أحمد سامي")).toBeInTheDocument();
    expect(
      within(upcomingSection).getByText(
        "حجز بدفع إلكتروني قيد الانتظار — يُؤكّد تلقائياً عبر بوابة الدفع فقط.",
      ),
    ).toBeInTheDocument();

    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /دفع أونلاين|استرداد|إلغاء/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/التشخيص|الروشتة/)).not.toBeInTheDocument();
  });

  it("renders error state with retry and empty state when no appointments exist", async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.resolve(
          jsonResponse(
            {
              error: { code: "SERVER_ERROR", message: "تعذر الاتصال بالخادم" },
            },
            500,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ today: [], upcoming: [] }));
    }) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "تعذر تحميل جدول الاستقبال" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));

    expect(
      await screen.findByRole("heading", {
        name: "لا توجد مواعيد مؤكدة حالياً",
      }),
    ).toBeInTheDocument();
  });

  it("checks in a patient while payment is pending and records fixed-fee cash payment", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/employee/appointments")) {
        return Promise.resolve(
          jsonResponse({ today: [TODAY_CASH_PENDING], upcoming: [] }),
        );
      }
      if (url.endsWith("/employee/appointments/CASH1001/check-in")) {
        return Promise.resolve(
          jsonResponse({
            appointment: {
              ...TODAY_CASH_PENDING,
              checkedInAt: "2026-12-06T11:55:00.000Z",
              checkedInBy: "emp-user-1",
            },
          }),
        );
      }
      if (url.endsWith("/employee/appointments/CASH1001/payment")) {
        return Promise.resolve(
          jsonResponse({
            appointment: {
              ...TODAY_CASH_PENDING,
              checkedInAt: "2026-12-06T11:55:00.000Z",
              checkedInBy: "emp-user-1",
              paymentStatus: "paid",
            },
            payment: {
              id: "pay-1",
              appointmentId: "emp-1",
              method: "cash",
              status: "paid",
              amount: 350,
              currency: "EGP",
              paidAt: "2026-12-06T11:56:00.000Z",
              recordedBy: "emp-user-1",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    const checkInBtn = await screen.findByRole("button", {
      name: "تسجيل الحضور",
    });
    fireEvent.click(checkInBtn);

    await waitFor(() => {
      expect(
        screen.getByText("تم تسجيل حضور المريض بنجاح."),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText("تسجيل الحضور: تم تسجيل الحضور"),
    ).toBeInTheDocument();

    const cashBtn = screen.getByRole("button", {
      name: "تسجيل الدفع نقداً (350 EGP)",
    });
    fireEvent.click(cashBtn);

    await waitFor(() => {
      expect(
        screen.getByText("تم تسجيل الدفع النقدي بالرسوم الثابتة بنجاح."),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText("حالة الدفع: الدفع نقداً في العيادة — مدفوع"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /تسجيل الدفع نقداً/ }),
    ).not.toBeInTheDocument();
  });

  it("shows identical Arabic not-found messages for wrong code and wrong phone and blocks check-in on cancelled bookings", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/employee/appointments")) {
        return Promise.resolve(jsonResponse({ today: [], upcoming: [] }));
      }
      if (url.includes("code=CANC3003&phone=01234567890")) {
        return Promise.resolve(jsonResponse({ appointment: CANCELLED_LOOKUP }));
      }
      if (url.includes("/appointments/lookup")) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "NOT_FOUND", message: "الحجز غير موجود" } },
            404,
          ),
        );
      }
      if (url.includes("/doctors/doc-1")) {
        return Promise.resolve(
          jsonResponse({ doctor: { id: "doc-1", consultationFee: 350 } }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    }) as typeof fetch;

    renderPage();
    await screen.findByRole("heading", { name: "لا توجد مواعيد مؤكدة حالياً" });

    const codeInput = screen.getByLabelText("رقم الحجز");
    const phoneInput = screen.getByLabelText("رقم الهاتف المحمول");
    const submitBtn = screen.getByRole("button", { name: /بحث عن الحجز/ });

    // Client-side validation on empty fields
    fireEvent.click(submitBtn);
    expect(screen.getByText("يرجى إدخال رقم الحجز")).toBeInTheDocument();

    // Wrong code
    fireEvent.change(codeInput, { target: { value: "WRNG0000" } });
    fireEvent.change(phoneInput, { target: { value: "01012345678" } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText("لم يتم العثور على الحجز"),
    ).toBeInTheDocument();

    // Wrong phone returns identical message
    fireEvent.change(codeInput, { target: { value: "CASH1001" } });
    fireEvent.change(phoneInput, { target: { value: "01099999999" } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText("لم يتم العثور على الحجز"),
    ).toBeInTheDocument();

    // Cancelled appointment blocks check-in and cash
    fireEvent.change(codeInput, { target: { value: "CANC3003" } });
    fireEvent.change(phoneInput, { target: { value: "01234567890" } });
    fireEvent.click(submitBtn);
    expect(await screen.findByText("سارة محمود")).toBeInTheDocument();
    expect(
      screen.getByText("لا يمكن تسجيل الحضور أو تحصيل الدفع لموعد ملغى."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /تسجيل الحضور/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /تسجيل الدفع نقداً/ }),
    ).not.toBeInTheDocument();
  });
});
