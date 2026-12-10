import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AdminAppointmentDto, PaymentRecord } from "../api/types";
import { ar } from "../content/ar";
import AdminAppointmentsPage from "./AdminAppointmentsPage";

const APPOINTMENT: AdminAppointmentDto = {
  id: "appt-1",
  code: "ABCD2345",
  doctor: {
    id: "doctor-1",
    nameAr: "د. كريم حسن",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  },
  patientName: "منى علي",
  patientPhone: "01012345678",
  patientUserId: null,
  startsAt: "2026-12-08T09:00:00.000Z",
  endsAt: "2026-12-08T09:30:00.000Z",
  status: "confirmed",
  paymentMethod: "cash",
  paymentStatus: "pending",
  checkedInAt: null,
  cancelledAt: null,
  cancelledBy: null,
  canCancel: true,
};

const PAYMENT: PaymentRecord = {
  id: "pay-1",
  appointmentId: "appt-1",
  method: "cash",
  status: "paid",
  amount: 300,
  currency: "EGP",
  checkoutUrl: null,
  paidAt: "2026-12-08T08:00:00.000Z",
  refundedAt: null,
  refundError: null,
  recordedBy: "employee-1",
  previousAmount: null,
  correctedAt: null,
  correctionReason: null,
  createdAt: "2026-12-08T08:00:00.000Z",
  updatedAt: "2026-12-08T08:00:00.000Z",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function appointmentsResponse(items: AdminAppointmentDto[] = [APPOINTMENT]) {
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: 20,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/appointments"]}>
      <AdminAppointmentsPage />
    </MemoryRouter>,
  );
}

describe("AdminAppointmentsPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renders appointment rows without any clinical text", async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(jsonResponse(appointmentsResponse())),
    ) as typeof fetch;

    renderPage();

    expect(await screen.findByText("منى علي")).toBeInTheDocument();
    expect(screen.getByText("ABCD2345")).toBeInTheDocument();
    expect(screen.getByText("د. كريم حسن")).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.appointments.noClinicalNotice),
    ).toBeInTheDocument();
    expect(screen.queryByText(ar.doctorWorkspace.symptomsLabel)).toBeNull();
    expect(
      screen.queryByText(ar.doctorWorkspace.prescriptionsTitle),
    ).toBeNull();
  });

  it("groups appointment operations in an aligned action tray", async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(jsonResponse(appointmentsResponse())),
    ) as typeof fetch;

    renderPage();

    const actionTray = await screen.findByRole("group", {
      name: ar.admin.appointments.tableActions,
    });

    expect(
      within(actionTray).getByRole("button", {
        name: ar.admin.appointments.paymentsButton,
      }),
    ).toBeInTheDocument();
    expect(
      within(actionTray).getByRole("button", {
        name: ar.admin.appointments.actionReschedule,
      }),
    ).toBeInTheDocument();
    expect(
      within(actionTray).getByRole("button", {
        name: ar.admin.appointments.actionNoShow,
      }),
    ).toBeInTheDocument();
    expect(
      within(actionTray).getByRole("button", {
        name: ar.admin.appointments.cancelButton,
      }),
    ).toBeInTheDocument();
  });

  it("applies the search and status filters to the request", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse(appointmentsResponse())),
    );
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    await screen.findByText("منى علي");

    fireEvent.change(screen.getByLabelText(ar.admin.appointments.searchLabel), {
      target: { value: "ABCD2345" },
    });
    fireEvent.change(screen.getByLabelText(ar.admin.appointments.statusLabel), {
      target: { value: "confirmed" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: ar.admin.appointments.applyButton }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("q=ABCD2345"),
        expect.anything(),
      );
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("status=confirmed"),
      expect.anything(),
    );
  });

  it("cancels an appointment after confirmation and updates the row", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (
        url.endsWith("/api/admin/appointments/appt-1/cancel") &&
        method === "POST"
      ) {
        return Promise.resolve(
          jsonResponse({
            appointment: {
              ...APPOINTMENT,
              status: "cancelled",
              cancelledAt: "2026-12-07T12:00:00.000Z",
              cancelledBy: "admin",
              canCancel: false,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse(appointmentsResponse()));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", {
        name: ar.admin.appointments.cancelButton,
      }),
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.appointments.cancelDialogConfirm,
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(ar.admin.appointments.cancelSuccess),
      ).toBeInTheDocument();
    });
    expect(
      within(screen.getByRole("table")).getByText(
        ar.booking.statusLabels.cancelled,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: ar.admin.appointments.cancelButton,
      }),
    ).toBeNull();
  });

  it("opens the payments panel and corrects a recorded amount", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/admin/payments?appointmentId=appt-1")) {
        return Promise.resolve(jsonResponse({ payments: [PAYMENT] }));
      }
      if (url.endsWith("/api/admin/payments/pay-1") && method === "PATCH") {
        return Promise.resolve(
          jsonResponse({
            payment: {
              ...PAYMENT,
              amount: 500,
              previousAmount: 300,
              correctedAt: "2026-12-07T12:30:00.000Z",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse(appointmentsResponse()));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", {
        name: ar.admin.appointments.paymentsButton,
      }),
    );

    expect(await screen.findByText("300 EGP")).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText(ar.admin.appointments.newAmountLabel),
      { target: { value: "500" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: ar.admin.appointments.correctionSubmit,
      }),
    );

    expect(await screen.findByText("500 EGP")).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.appointments.correctionSuccess),
    ).toBeInTheDocument();

    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/admin/payments/pay-1") &&
        (init as RequestInit | undefined)?.method === "PATCH",
    );
    expect(JSON.parse(String((patchCall?.[1] as RequestInit).body))).toEqual({
      amount: 500,
    });
  });
});
