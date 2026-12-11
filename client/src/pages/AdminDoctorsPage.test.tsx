import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AdminDoctorDto } from "../api/types";
import { ar } from "../content/ar";
import AdminDoctorsPage from "./AdminDoctorsPage";

const DOCTOR: AdminDoctorDto = {
  id: "doctor-1",
  nameAr: "د. مريم أحمد",
  titleAr: "طبيبة أطفال",
  specialty: { id: "spec-1", nameAr: "أطفال" },
  yearsOfExperience: 8,
  bioAr: "",
  servicesAr: [],
  languagesAr: [],
  consultationFee: 300,
  imageUrl: null,
  weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
  timeOff: [],
  isActive: true,
  hasAccount: true,
  createdAt: "2026-12-01T10:00:00.000Z",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/doctors"]}>
      <AdminDoctorsPage />
    </MemoryRouter>,
  );
}

describe("AdminDoctorsPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows a loading label while the doctors table is fetched", () => {
    globalThis.fetch = vi.fn(
      () => new Promise<Response>(() => {}),
    ) as typeof fetch;

    renderPage();

    expect(screen.getByText(ar.admin.loadingDoctors)).toBeInTheDocument();
  });

  it("shows an Arabic error state with a retry action", async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(
        jsonResponse(
          { error: { code: "SERVER_ERROR", message: "خطأ في الخادم" } },
          500,
        ),
      ),
    ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByText(ar.admin.loadDoctorsError),
    ).toBeInTheDocument();
    expect(screen.getByText("خطأ في الخادم")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: ar.common.retry }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when no doctors exist", async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(jsonResponse({ doctors: [] })),
    ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByText(ar.admin.emptyDoctorsTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(ar.admin.emptyDoctorsBody)).toBeInTheDocument();
  });

  it("renders doctor rows with schedule, fee and status badges", async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(jsonResponse({ doctors: [DOCTOR] })),
    ) as typeof fetch;

    renderPage();

    expect(await screen.findByText(DOCTOR.nameAr)).toBeInTheDocument();
    expect(screen.getByText("أطفال")).toBeInTheDocument();
    expect(screen.getByText("300 EGP")).toBeInTheDocument();
    expect(screen.getByText("الأحد 09:00–17:00")).toBeInTheDocument();
    expect(screen.getByText(ar.admin.activeBadge)).toBeInTheDocument();
    expect(screen.getByText(ar.admin.accountBadge)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ar.admin.editButton }),
    ).toHaveAttribute("href", "/admin/doctors/doctor-1/edit");
  });

  it("soft-deletes a doctor after confirmation and updates the badge", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/admin/doctors/doctor-1") && method === "DELETE") {
        return Promise.resolve(
          jsonResponse({ doctor: { ...DOCTOR, isActive: false } }),
        );
      }
      return Promise.resolve(jsonResponse({ doctors: [DOCTOR] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: ar.admin.deactivateButton }),
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.deactivateDialogConfirm,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText(ar.admin.inactiveBadge)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/admin/doctors/doctor-1"),
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(screen.queryByText(ar.admin.deactivateDialogTitle)).toBeNull();
  });

  it("reactivates an inactive doctor", async () => {
    const inactive = { ...DOCTOR, isActive: false };
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/admin/doctors/doctor-1") && method === "PATCH") {
        expect(JSON.parse(String(init?.body))).toEqual({ isActive: true });
        return Promise.resolve(jsonResponse({ doctor: DOCTOR }));
      }
      return Promise.resolve(jsonResponse({ doctors: [inactive] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: ar.admin.reactivateButton }),
    );

    await waitFor(() => {
      expect(screen.getByText(ar.admin.activeBadge)).toBeInTheDocument();
    });
    expect(screen.getByText(ar.admin.reactivateSuccess)).toBeInTheDocument();
  });

  it("permanently deletes a doctor after confirmation and removes the row", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (
        url.endsWith("/api/admin/doctors/doctor-1/permanent") &&
        method === "DELETE"
      ) {
        return Promise.resolve(jsonResponse({ id: "doctor-1" }));
      }
      return Promise.resolve(jsonResponse({ doctors: [DOCTOR] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: ar.admin.deleteDoctorButton }),
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.deleteDoctorDialogConfirm,
      }),
    );

    await waitFor(() => {
      expect(screen.queryByText(DOCTOR.nameAr)).toBeNull();
    });
    expect(screen.getByText(ar.admin.deleteDoctorSuccess)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/admin/doctors/doctor-1/permanent"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
