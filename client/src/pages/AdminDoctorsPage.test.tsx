import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ApiError, deleteAdminDoctor, fetchAllAdminDoctors } from "../api";
import type { AdminDoctor } from "../api/types";
import { ar } from "../content/ar";
import AdminDoctorsPage from "./AdminDoctorsPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    fetchAllAdminDoctors: vi.fn(),
    deleteAdminDoctor: vi.fn(),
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

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminDoctorsPage />
    </MemoryRouter>,
  );
}

describe("AdminDoctorsPage", () => {
  beforeEach(() => {
    vi.mocked(fetchAllAdminDoctors).mockReset();
    vi.mocked(deleteAdminDoctor).mockReset();
  });

  it("shows the HAS_FUTURE_APPOINTMENTS refusal message when deletion fails", async () => {
    vi.mocked(fetchAllAdminDoctors).mockResolvedValue([DOCTOR]);
    vi.mocked(deleteAdminDoctor).mockRejectedValue(
      new ApiError(
        409,
        "HAS_FUTURE_APPOINTMENTS",
        "لا يمكن حذف الطبيب لوجود مواعيد قادمة مؤكدة",
      ),
    );

    renderPage();

    await screen.findByText(DOCTOR.nameAr);
    fireEvent.click(
      screen.getByRole("button", {
        name: `${ar.admin.doctors.deleteAction} ${DOCTOR.nameAr}`,
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: ar.admin.doctors.deleteConfirmTitle,
    });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.doctors.deleteConfirmYes,
      }),
    );

    expect(
      await screen.findByText(ar.admin.doctors.hasFutureAppointments),
    ).toBeInTheDocument();
    expect(deleteAdminDoctor).toHaveBeenCalledWith(DOCTOR.id);
  });

  it("updates the deleted doctor row to show the inactive badge instead of removing it", async () => {
    vi.mocked(fetchAllAdminDoctors).mockResolvedValue([DOCTOR]);
    vi.mocked(deleteAdminDoctor).mockResolvedValue({
      doctor: { ...DOCTOR, isActive: false },
    });

    renderPage();

    await screen.findByText(DOCTOR.nameAr);
    expect(screen.getByText(ar.admin.doctors.activeBadge)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: `${ar.admin.doctors.deleteAction} ${DOCTOR.nameAr}`,
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: ar.admin.doctors.deleteConfirmTitle,
    });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.doctors.deleteConfirmYes,
      }),
    );

    expect(
      await screen.findByText(ar.admin.doctors.deleteSuccess),
    ).toBeInTheDocument();
    expect(screen.getByText(DOCTOR.nameAr)).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.doctors.inactiveBadge),
    ).toBeInTheDocument();
  });

  it("filters the doctor table with the search field and displays rating and accessible edit link", async () => {
    vi.mocked(fetchAllAdminDoctors).mockResolvedValue([DOCTOR]);
    renderPage();

    await screen.findByText(DOCTOR.nameAr);
    expect(screen.getByText(String(DOCTOR.rating))).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: `${ar.admin.doctors.editAction} ${DOCTOR.nameAr}`,
      }),
    ).toHaveAttribute("href", `/admin/doctors/${DOCTOR.id}/edit`);

    fireEvent.change(screen.getByLabelText(ar.admin.doctors.searchLabel), {
      target: { value: "غير موجود" },
    });

    await waitFor(() => {
      expect(
        screen.getByText(ar.admin.doctors.noMatchesTitle),
      ).toBeInTheDocument();
    });
  });
});
