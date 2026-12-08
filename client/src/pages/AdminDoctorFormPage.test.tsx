import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { AdminDoctorDto } from "../api/types";
import { ar } from "../content/ar";
import AdminDoctorFormPage from "./AdminDoctorFormPage";

const METADATA = {
  specialties: [{ id: "spec-1", nameAr: "أطفال" }],
  areas: [{ id: "area-1", nameAr: "مدينة نصر" }],
};

const EXISTING_DOCTOR: AdminDoctorDto = {
  id: "doctor-1",
  nameAr: "د. مريم أحمد",
  titleAr: "طبيبة أطفال",
  specialty: { id: "spec-1", nameAr: "أطفال" },
  area: { id: "area-1", nameAr: "مدينة نصر" },
  yearsOfExperience: 8,
  rating: 4.8,
  reviewCount: 120,
  consultationFee: 300,
  clinicName: "عيادة الشفاء",
  clinicAddress: "شارع مكرم عبيد",
  imageUrl: null,
  weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
  timeOff: [],
  isActive: true,
  hasAccount: false,
  createdAt: "2026-12-01T10:00:00.000Z",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderForm(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/doctors/new" element={<AdminDoctorFormPage />} />
        <Route
          path="/admin/doctors/:id/edit"
          element={<AdminDoctorFormPage />}
        />
        <Route path="/admin/doctors" element={<div>قائمة الأطباء</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillCoreFields() {
  fireEvent.change(screen.getByLabelText(ar.admin.nameLabel), {
    target: { value: "د. سارة علي" },
  });
  fireEvent.change(screen.getByLabelText(ar.admin.titleLabel), {
    target: { value: "أخصائية جلدية" },
  });
  fireEvent.change(screen.getByLabelText(ar.admin.specialtyLabel), {
    target: { value: "spec-1" },
  });
  fireEvent.change(screen.getByLabelText(ar.admin.areaLabel), {
    target: { value: "area-1" },
  });
  fireEvent.change(screen.getByLabelText(ar.admin.feeLabel), {
    target: { value: "350" },
  });
  fireEvent.change(screen.getByLabelText(ar.admin.clinicNameLabel), {
    target: { value: "عيادة النور" },
  });
  fireEvent.change(screen.getByLabelText(ar.admin.clinicAddressLabel), {
    target: { value: "شارع الجيش" },
  });
}

describe("AdminDoctorFormPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("blocks submission and shows inline errors when required fields are empty", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/metadata")) {
        return Promise.resolve(jsonResponse(METADATA));
      }
      return Promise.resolve(jsonResponse({ doctors: [] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderForm("/admin/doctors/new");

    fireEvent.click(
      await screen.findByRole("button", { name: ar.admin.saveButton }),
    );

    expect(screen.getByText(ar.admin.invalidName)).toBeInTheDocument();
    expect(screen.getByText(ar.admin.invalidSpecialty)).toBeInTheDocument();
    expect(screen.getByText(ar.admin.invalidFee)).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        (call) => (call[1] as RequestInit | undefined)?.method === "POST",
      ),
    ).toBe(false);
  });

  it("creates a doctor with the weekly schedule and links a doctor account", async () => {
    const createdDoctor: AdminDoctorDto = {
      ...EXISTING_DOCTOR,
      id: "doctor-new",
      nameAr: "د. سارة علي",
      titleAr: "أخصائية جلدية",
      consultationFee: 350,
      clinicName: "عيادة النور",
      clinicAddress: "شارع الجيش",
      hasAccount: false,
    };

    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/metadata")) {
        return Promise.resolve(jsonResponse(METADATA));
      }
      if (url.endsWith("/api/admin/doctors") && method === "POST") {
        return Promise.resolve(jsonResponse({ doctor: createdDoctor }, 201));
      }
      if (url.endsWith("/api/admin/doctors/doctor-new/account")) {
        return Promise.resolve(
          jsonResponse(
            { user: { id: "user-9", email: "sara@example.com" } },
            201,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ doctors: [] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderForm("/admin/doctors/new");

    await screen.findByLabelText(ar.admin.nameLabel);
    fillCoreFields();
    fireEvent.click(
      screen.getByRole("button", { name: ar.admin.schedule.addButton }),
    );
    fireEvent.change(screen.getByLabelText(ar.admin.accountEmailLabel), {
      target: { value: "sara@example.com" },
    });
    fireEvent.change(screen.getByLabelText(ar.admin.accountPasswordLabel), {
      target: { value: "StrongPass123" },
    });

    fireEvent.click(screen.getByRole("button", { name: ar.admin.saveButton }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith("/api/admin/doctors") &&
            (init as RequestInit | undefined)?.method === "POST",
        ),
      ).toBe(true);
    });

    const doctorCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/admin/doctors") &&
        (init as RequestInit | undefined)?.method === "POST",
    );
    const body = JSON.parse(String((doctorCall?.[1] as RequestInit).body));

    expect(body.nameAr).toBe("د. سارة علي");
    expect(body.specialtyId).toBe("spec-1");
    expect(body.areaId).toBe("area-1");
    expect(body.consultationFee).toBe(350);
    expect(body.weeklySchedule).toEqual([
      { dayOfWeek: 0, startTime: "09:00", endTime: "17:00" },
    ]);

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith("/api/admin/doctors/doctor-new/account"),
        ),
      ).toBe(true);
    });

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(ar.admin.createSuccess);
  });

  it("maps server validation fields onto the matching inputs", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/metadata")) {
        return Promise.resolve(jsonResponse(METADATA));
      }
      if (url.endsWith("/api/admin/doctors") && method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "VALIDATION_ERROR",
                message: "بيانات غير صحيحة",
                fields: { nameAr: "اسم الطبيب مطلوب" },
              },
            },
            400,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ doctors: [] }));
    }) as typeof fetch;

    renderForm("/admin/doctors/new");

    await screen.findByLabelText(ar.admin.nameLabel);
    fillCoreFields();
    fireEvent.click(screen.getByRole("button", { name: ar.admin.saveButton }));

    expect(await screen.findByText("اسم الطبيب مطلوب")).toBeInTheDocument();
    expect(await screen.findByText("بيانات غير صحيحة")).toBeInTheDocument();
  });

  it("prefills an existing doctor and updates it without replacing an unchanged schedule", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/metadata")) {
        return Promise.resolve(jsonResponse(METADATA));
      }
      if (url.endsWith("/api/admin/doctors/doctor-1") && method === "PATCH") {
        return Promise.resolve(
          jsonResponse({
            doctor: { ...EXISTING_DOCTOR, consultationFee: 450 },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ doctors: [EXISTING_DOCTOR] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderForm("/admin/doctors/doctor-1/edit");

    const nameInput = await screen.findByDisplayValue(EXISTING_DOCTOR.nameAr);
    expect(nameInput).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(ar.admin.feeLabel), {
      target: { value: "450" },
    });
    fireEvent.click(screen.getByRole("button", { name: ar.admin.saveButton }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith("/api/admin/doctors/doctor-1") &&
            (init as RequestInit | undefined)?.method === "PATCH",
        ),
      ).toBe(true);
    });

    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/admin/doctors/doctor-1") &&
        (init as RequestInit | undefined)?.method === "PATCH",
    );
    const body = JSON.parse(String((patchCall?.[1] as RequestInit).body));
    expect(body.consultationFee).toBe(450);
    expect(
      fetchMock.mock.calls.some(
        ([, init]) => (init as RequestInit | undefined)?.method === "PUT",
      ),
    ).toBe(false);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(ar.admin.updateSuccess);
  });
});
