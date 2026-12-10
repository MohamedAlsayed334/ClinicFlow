import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { QueueAppointmentDto } from "../api/types";
import { ar } from "../content/ar";
import DoctorAppointmentsPage from "./DoctorAppointmentsPage";

const DOCTOR = {
  id: "doctor-1",
  nameAr: "د. كريم حسن",
  clinicName: "عيادة طبّي",
  clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  consultationFee: 300,
};

const TODAY_APPOINTMENT: QueueAppointmentDto = {
  id: "appt-today",
  code: "TODY1234",
  patientName: "منى علي",
  patientPhone: "01012345678",
  startsAt: "2026-12-07T09:00:00.000Z",
  endsAt: "2026-12-07T09:30:00.000Z",
  status: "confirmed",
  paymentMethod: "cash",
  paymentStatus: "paid",
  checkedInAt: "2026-12-07T08:55:00.000Z",
  checkedInBy: "employee-1",
  doctor: DOCTOR,
};

const UPCOMING_APPOINTMENT: QueueAppointmentDto = {
  ...TODAY_APPOINTMENT,
  id: "appt-upcoming",
  code: "UPCM5678",
  patientName: "أحمد محمد",
  patientPhone: "01198765432",
  startsAt: "2026-12-08T11:00:00.000Z",
  endsAt: "2026-12-08T11:30:00.000Z",
  paymentMethod: "online",
  paymentStatus: "pending",
  checkedInAt: null,
  checkedInBy: null,
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/doctor/appointments"]}>
      <DoctorAppointmentsPage />
    </MemoryRouter>,
  );
}

describe("DoctorAppointmentsPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows a loading state while the doctor queue is fetched", () => {
    globalThis.fetch = vi.fn(
      () => new Promise<Response>(() => undefined),
    ) as typeof fetch;

    renderPage();

    expect(
      screen.getByText(ar.doctorWorkspace.loadingLabel),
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
        jsonResponse({ today: [TODAY_APPOINTMENT], upcoming: [] }),
      );
    }) as typeof fetch;

    renderPage();

    expect(
      await screen.findByText(ar.doctorWorkspace.errorTitle),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: ar.common.retry }));

    expect(await screen.findByText("منى علي")).toBeInTheDocument();
  });

  it("renders an empty state when the doctor has no appointments", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ today: [], upcoming: [] }),
      ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: ar.doctorWorkspace.emptyTitle,
      }),
    ).toBeInTheDocument();
  });

  it("renders today and upcoming queues with badges and patient file links", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        today: [TODAY_APPOINTMENT],
        upcoming: [UPCOMING_APPOINTMENT],
      }),
    ) as typeof fetch;

    renderPage();

    expect(await screen.findByText("منى علي")).toBeInTheDocument();
    expect(screen.getByText("أحمد محمد")).toBeInTheDocument();

    const todayRegion = screen.getByRole("region", {
      name: ar.doctorWorkspace.todayTitle,
    });
    const upcomingRegion = screen.getByRole("region", {
      name: ar.doctorWorkspace.upcomingTitle,
    });

    expect(
      within(todayRegion).getByText(/حالة الحجز: مؤكد/),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getByText(/الدفع نقداً في العيادة — مدفوع/),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getByText(/تسجيل الحضور: تم تسجيل الحضور/),
    ).toBeInTheDocument();

    expect(
      within(upcomingRegion).getByText(/الدفع الإلكتروني — معلق/),
    ).toBeInTheDocument();
    expect(
      within(upcomingRegion).getByText(/لم يتم تسجيل الحضور/),
    ).toBeInTheDocument();

    expect(
      within(todayRegion).getByText(TODAY_APPOINTMENT.code),
    ).toBeInTheDocument();
    expect(
      within(upcomingRegion).getByText(UPCOMING_APPOINTMENT.code),
    ).toBeInTheDocument();

    const patientFileLinks = screen.getAllByRole("link", {
      name: ar.doctorWorkspace.openPatientFile,
    });
    expect(patientFileLinks).toHaveLength(2);
    expect(patientFileLinks[0]).toHaveAttribute(
      "href",
      `/doctor/patients/${encodeURIComponent(
        TODAY_APPOINTMENT.patientPhone,
      )}?code=${encodeURIComponent(TODAY_APPOINTMENT.code)}`,
    );
    expect(patientFileLinks[1]).toHaveAttribute(
      "href",
      `/doctor/patients/${encodeURIComponent(
        UPCOMING_APPOINTMENT.patientPhone,
      )}?code=${encodeURIComponent(UPCOMING_APPOINTMENT.code)}`,
    );
  });
});
