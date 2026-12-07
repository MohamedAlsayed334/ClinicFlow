import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  cancelAdminAppointment,
  fetchAdminAppointments,
  fetchAllAdminDoctors,
} from "../api";
import type { AdminAppointment, AdminDoctor } from "../api/types";
import { ar } from "../content/ar";
import AdminAppointmentsPage from "./AdminAppointmentsPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    fetchAdminAppointments: vi.fn(),
    fetchAllAdminDoctors: vi.fn(),
    cancelAdminAppointment: vi.fn(),
  };
});

const DOCTOR: AdminDoctor = {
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
  weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
  isActive: true,
};

const APPOINTMENT: AdminAppointment = {
  code: "AB12CD34",
  status: "confirmed",
  startsAt: "2026-12-10T10:00:00.000Z",
  endsAt: "2026-12-10T10:30:00.000Z",
  patientName: "أحمد محمد",
  patientPhone: "01012345678",
  cancelledAt: null,
  cancelledBy: null,
  canCancel: true,
  doctor: {
    id: DOCTOR.id,
    nameAr: DOCTOR.nameAr,
    titleAr: DOCTOR.titleAr,
    clinicName: DOCTOR.clinicName,
    clinicAddress: DOCTOR.clinicAddress,
    consultationFee: DOCTOR.consultationFee,
  },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminAppointmentsPage />
    </MemoryRouter>,
  );
}

describe("AdminAppointmentsPage", () => {
  beforeEach(() => {
    vi.mocked(fetchAdminAppointments).mockReset();
    vi.mocked(fetchAllAdminDoctors).mockReset();
    vi.mocked(cancelAdminAppointment).mockReset();
    vi.mocked(fetchAllAdminDoctors).mockResolvedValue([DOCTOR]);
  });

  it("cancels an appointment and updates the row", async () => {
    vi.mocked(fetchAdminAppointments).mockResolvedValue({
      items: [APPOINTMENT],
      total: 1,
      page: 1,
      pageSize: 10,
    });
    vi.mocked(cancelAdminAppointment).mockResolvedValue({
      appointment: {
        ...APPOINTMENT,
        status: "cancelled",
        cancelledAt: "2026-12-06T10:00:00.000Z",
        cancelledBy: "admin",
        canCancel: false,
      },
    });

    renderPage();

    await screen.findByText(APPOINTMENT.code);
    fireEvent.click(
      screen.getByRole("button", {
        name: `${ar.admin.appointments.cancelAction} ${APPOINTMENT.code}`,
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: ar.admin.appointments.cancelConfirmTitle,
    });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.appointments.cancelConfirmYes,
      }),
    );

    expect(
      await screen.findByText(ar.admin.appointments.cancelSuccess),
    ).toBeInTheDocument();
    expect(cancelAdminAppointment).toHaveBeenCalledWith(APPOINTMENT.code);
    expect(
      screen.getByText(ar.admin.appointments.cancelledStatus, {
        selector: ".cf-status-pill",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.appointments.cancelledByAdmin, {
        exact: false,
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: `${ar.admin.appointments.cancelAction} ${APPOINTMENT.code}`,
        }),
      ).not.toBeInTheDocument();
    });
  });

  it("filters appointments using the status chips", async () => {
    vi.mocked(fetchAdminAppointments).mockResolvedValue({
      items: [APPOINTMENT],
      total: 1,
      page: 1,
      pageSize: 10,
    });

    renderPage();

    await screen.findByText(APPOINTMENT.code);

    const confirmedChip = screen.getByRole("button", {
      name: ar.admin.appointments.confirmedStatus,
    });
    fireEvent.click(confirmedChip);

    await waitFor(() => {
      expect(fetchAdminAppointments).toHaveBeenCalledWith({
        status: "confirmed",
        doctorId: undefined,
        date: undefined,
        page: 1,
        pageSize: 10,
      });
    });
    expect(confirmedChip).toHaveAttribute("aria-pressed", "true");
  });
});
