import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { createAdminDoctor, fetchMetadata, findAdminDoctorById } from "../api";
import type { AdminDoctor } from "../api/types";
import { ar } from "../content/ar";
import AdminDoctorFormPage from "./AdminDoctorFormPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    fetchMetadata: vi.fn(),
    createAdminDoctor: vi.fn(),
    findAdminDoctorById: vi.fn(),
  };
});

const METADATA = {
  specialties: [{ id: "spec-1", nameAr: "أطفال" }],
  areas: [{ id: "area-1", nameAr: "مدينة نصر" }],
};

const CREATED_DOCTOR: AdminDoctor = {
  id: "doc-1",
  nameAr: "د. سارة أحمد",
  titleAr: "طبيبة أطفال",
  specialty: { id: "spec-1", nameAr: "أطفال" },
  area: { id: "area-1", nameAr: "مدينة نصر" },
  yearsOfExperience: 8,
  rating: 4.5,
  reviewCount: 120,
  consultationFee: 300,
  clinicName: "عيادة الشفاء",
  clinicAddress: "شارع مكرم عبيد",
  weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
  isActive: true,
};

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-display">{location.pathname}</div>;
}

function renderCreateForm() {
  return render(
    <MemoryRouter initialEntries={["/admin/doctors/new"]}>
      <Routes>
        <Route path="/admin/doctors/new" element={<AdminDoctorFormPage />} />
        <Route path="*" element={<LocationDisplay />} />
      </Routes>
    </MemoryRouter>,
  );
}

function field(label: RegExp) {
  return screen.getByLabelText(label);
}

function fillRequiredFields() {
  fireEvent.change(field(/^اسم الطبيب/), {
    target: { value: "د. سارة أحمد" },
  });
  fireEvent.change(field(/^المسمى الوظيفي/), {
    target: { value: "طبيبة أطفال" },
  });
  fireEvent.change(field(/^التخصص/), { target: { value: "spec-1" } });
  fireEvent.change(field(/^المنطقة/), { target: { value: "area-1" } });
  fireEvent.change(field(/^سنوات الخبرة/), { target: { value: "8" } });
  fireEvent.change(field(/^التقييم/), { target: { value: "4.5" } });
  fireEvent.change(field(/^عدد المراجعات/), { target: { value: "120" } });
  fireEvent.change(field(/^سعر الكشف/), { target: { value: "300" } });
  fireEvent.change(field(/^اسم العيادة/), {
    target: { value: "عيادة الشفاء" },
  });
  fireEvent.change(field(/^عنوان العيادة/), {
    target: { value: "شارع مكرم عبيد" },
  });
}

async function renderReadyForm() {
  renderCreateForm();
  await screen.findByLabelText(/^اسم الطبيب/);
}

describe("AdminDoctorFormPage schedule editor", () => {
  beforeEach(() => {
    vi.mocked(fetchMetadata).mockReset();
    vi.mocked(createAdminDoctor).mockReset();
    vi.mocked(findAdminDoctorById).mockReset();
    vi.mocked(fetchMetadata).mockResolvedValue(METADATA);
  });

  it("rejects a schedule with an invalid time range and ratings with more than one decimal place", async () => {
    await renderReadyForm();
    fillRequiredFields();
    fireEvent.change(field(/^التقييم/), { target: { value: "4.55" } });

    fireEvent.click(screen.getByLabelText(ar.weekdays[0]));
    fireEvent.change(
      screen.getByLabelText(
        `${ar.weekdays[0]} ${ar.admin.doctorForm.endTimeLabel}`,
      ),
      { target: { value: "09:00" } },
    );

    fireEvent.click(
      screen.getByRole("button", { name: ar.admin.doctorForm.saveButton }),
    );

    expect(
      screen.getByText(ar.admin.doctorForm.invalidRating),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.doctorForm.invalidTimeRange),
    ).toBeInTheDocument();
    expect(createAdminDoctor).not.toHaveBeenCalled();
  });

  it("allows creating a doctor with an empty schedule", async () => {
    vi.mocked(createAdminDoctor).mockResolvedValue({
      doctor: { ...CREATED_DOCTOR, weeklySchedule: [] },
    });
    await renderReadyForm();
    fillRequiredFields();

    fireEvent.click(
      screen.getByRole("button", { name: ar.admin.doctorForm.saveButton }),
    );

    await waitFor(() => {
      expect(createAdminDoctor).toHaveBeenCalledWith(
        expect.objectContaining({ weeklySchedule: [] }),
      );
    });
  });

  it("creates a doctor with the selected weekly schedule", async () => {
    vi.mocked(createAdminDoctor).mockResolvedValue({
      doctor: CREATED_DOCTOR,
    });
    await renderReadyForm();
    fillRequiredFields();

    fireEvent.click(screen.getByLabelText(ar.weekdays[0]));
    fireEvent.click(
      screen.getByRole("button", { name: ar.admin.doctorForm.saveButton }),
    );

    await waitFor(() => {
      expect(createAdminDoctor).toHaveBeenCalledTimes(1);
    });

    expect(createAdminDoctor).toHaveBeenCalledWith({
      nameAr: "د. سارة أحمد",
      titleAr: "طبيبة أطفال",
      specialty: "spec-1",
      area: "area-1",
      yearsOfExperience: 8,
      rating: 4.5,
      reviewCount: 120,
      consultationFee: 300,
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
    });

    expect(await screen.findByText("/admin/doctors")).toBeInTheDocument();
  });
});
