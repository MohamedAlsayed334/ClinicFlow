import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ApiError, fetchAdminAppointments, fetchAllAdminDoctors } from "../api";
import type {
  AdminAppointment,
  AdminAppointmentFilters,
  AdminDoctor,
  User,
} from "../api/types";
import { ar } from "../content/ar";
import {
  AuthContext,
  type AuthContextValue,
} from "../context/authContextValue";
import { getCairoTodayIsoDate } from "../utils/dateTime";
import AdminDashboardPage from "./AdminDashboardPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    fetchAllAdminDoctors: vi.fn(),
    fetchAdminAppointments: vi.fn(),
  };
});

const ADMIN: User = {
  id: "admin-1",
  name: "إدارة طبّي",
  email: "admin@example.com",
  role: "admin",
};

function makeDoctor(id: string, isActive: boolean): AdminDoctor {
  return {
    id,
    nameAr: `د. طبيب ${id}`,
    titleAr: "أخصائي باطنة",
    specialty: { id: "spec-1", nameAr: "باطنة" },
    area: { id: "area-1", nameAr: "مدينة نصر" },
    yearsOfExperience: 7,
    rating: 4.8,
    reviewCount: 40,
    consultationFee: 300,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
    isActive,
  };
}

function makeAppointment(
  code: string,
  patientName: string,
  startsAt: string,
): AdminAppointment {
  return {
    code,
    status: "confirmed",
    startsAt,
    endsAt: startsAt,
    patientName,
    patientPhone: "01012345678",
    cancelledAt: null,
    cancelledBy: null,
    canCancel: true,
    doctor: {
      id: "doc-1",
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      consultationFee: 300,
    },
  };
}

function renderDashboard() {
  const value: AuthContextValue = {
    user: ADMIN,
    isLoading: false,
    me: async () => ADMIN,
    login: async () => ADMIN,
    register: async () => ADMIN,
    logout: async () => undefined,
  };

  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthContext.Provider value={value}>
        <AdminDashboardPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

function findCardByHeading(heading: string): HTMLElement {
  const titleElement = screen.getByRole("heading", { name: heading });
  const card = titleElement.closest(".cf-card");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`Card not found for heading: ${heading}`);
  }
  return card;
}

describe("AdminDashboardPage", () => {
  beforeEach(() => {
    vi.mocked(fetchAllAdminDoctors).mockReset();
    vi.mocked(fetchAdminAppointments).mockReset();
  });

  it("renders greeting, quick actions, stat cards, and the 5 nearest upcoming confirmed appointments", async () => {
    const cairoToday = getCairoTodayIsoDate();
    const now = Date.now();
    const futureHours = (hours: number) =>
      new Date(now + hours * 60 * 60 * 1000).toISOString();
    const pastHour = new Date(now - 2 * 60 * 60 * 1000).toISOString();

    const doctors = [
      makeDoctor("1", true),
      makeDoctor("2", true),
      makeDoctor("3", false),
    ];

    const upcomingItems = [
      makeAppointment("UP000006", "مريض 6", futureHours(12)),
      makeAppointment("UP000005", "مريض 5", futureHours(10)),
      makeAppointment("UP000004", "مريض 4", futureHours(8)),
      makeAppointment("UP000003", "مريض 3", futureHours(6)),
      makeAppointment("UP000002", "مريض 2", futureHours(4)),
      makeAppointment("UP000001", "مريض 1", futureHours(2)),
      makeAppointment("PAST0001", "مريض سابق", pastHour),
    ];

    vi.mocked(fetchAllAdminDoctors).mockResolvedValue(doctors);
    vi.mocked(fetchAdminAppointments).mockImplementation(
      async (filters: AdminAppointmentFilters = {}) => {
        if (filters.status === "confirmed" && filters.date) {
          return { items: [], total: 4, page: 1, pageSize: 1 };
        }
        if (filters.status === "cancelled") {
          return { items: [], total: 2, page: 1, pageSize: 1 };
        }
        if (filters.status === "confirmed" && filters.pageSize === 1) {
          return { items: [], total: 11, page: 1, pageSize: 1 };
        }
        return {
          items: upcomingItems,
          total: upcomingItems.length,
          page: 1,
          pageSize: 20,
        };
      },
    );

    renderDashboard();

    expect(
      screen.getByRole("heading", {
        name: `${ar.admin.dashboard.greetingPrefix} ${ADMIN.name}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ar.admin.dashboard.addDoctorAction }),
    ).toHaveAttribute("href", "/admin/doctors/new");
    expect(
      screen.getByRole("link", {
        name: ar.admin.dashboard.viewAppointmentsAction,
      }),
    ).toHaveAttribute("href", "/admin/appointments");

    await waitFor(() => {
      expect(
        within(
          findCardByHeading(ar.admin.dashboard.totalDoctorsLabel),
        ).getByText("3"),
      ).toBeInTheDocument();
    });

    expect(
      within(
        findCardByHeading(ar.admin.dashboard.activeDoctorsLabel),
      ).getByText("2"),
    ).toBeInTheDocument();
    expect(
      within(
        findCardByHeading(ar.admin.dashboard.todayConfirmedLabel),
      ).getByText("4"),
    ).toBeInTheDocument();
    expect(
      within(findCardByHeading(ar.admin.dashboard.allConfirmedLabel)).getByText(
        "11",
      ),
    ).toBeInTheDocument();
    expect(
      within(findCardByHeading(ar.admin.dashboard.cancelledLabel)).getByText(
        "2",
      ),
    ).toBeInTheDocument();

    expect(fetchAdminAppointments).toHaveBeenCalledWith({
      status: "confirmed",
      date: cairoToday,
      page: 1,
      pageSize: 1,
    });
    expect(fetchAdminAppointments).toHaveBeenCalledWith({
      status: "confirmed",
      page: 1,
      pageSize: 1,
    });
    expect(fetchAdminAppointments).toHaveBeenCalledWith({
      status: "cancelled",
      page: 1,
      pageSize: 1,
    });

    const nextCard = findCardByHeading(
      ar.admin.dashboard.nextAppointmentsTitle,
    );
    const listItems = within(nextCard).getAllByRole("listitem");
    expect(listItems).toHaveLength(5);
    expect(listItems[0]).toHaveTextContent("مريض 1");
    expect(listItems[0]).toHaveTextContent("UP000001");
    expect(listItems[0]).toHaveTextContent("د. مريم أحمد");
    expect(listItems[0]).toHaveTextContent(
      ar.admin.appointments.confirmedStatus,
    );
    expect(listItems[4]).toHaveTextContent("مريض 5");
    expect(within(nextCard).queryByText("مريض 6")).not.toBeInTheDocument();
    expect(within(nextCard).queryByText("مريض سابق")).not.toBeInTheDocument();
  });

  it("isolates failure to a single card and recovers when retrying that card", async () => {
    let failCancelled = true;

    vi.mocked(fetchAllAdminDoctors).mockResolvedValue([makeDoctor("1", true)]);
    vi.mocked(fetchAdminAppointments).mockImplementation(
      async (filters: AdminAppointmentFilters = {}) => {
        if (filters.status === "cancelled") {
          if (failCancelled) {
            throw new ApiError(500, "SERVER_ERROR", "تعذر تحميل الملغاة");
          }
          return { items: [], total: 5, page: 1, pageSize: 1 };
        }
        if (filters.status === "confirmed" && filters.date) {
          return { items: [], total: 3, page: 1, pageSize: 1 };
        }
        if (filters.status === "confirmed" && filters.pageSize === 1) {
          return { items: [], total: 9, page: 1, pageSize: 1 };
        }
        return { items: [], total: 0, page: 1, pageSize: 20 };
      },
    );

    renderDashboard();

    const cancelledCard = findCardByHeading(ar.admin.dashboard.cancelledLabel);
    expect(
      await within(cancelledCard).findByText("تعذر تحميل الملغاة"),
    ).toBeInTheDocument();

    expect(
      within(findCardByHeading(ar.admin.dashboard.totalDoctorsLabel)).getByText(
        "1",
      ),
    ).toBeInTheDocument();
    expect(
      within(
        findCardByHeading(ar.admin.dashboard.todayConfirmedLabel),
      ).getByText("3"),
    ).toBeInTheDocument();
    expect(
      within(findCardByHeading(ar.admin.dashboard.allConfirmedLabel)).getByText(
        "9",
      ),
    ).toBeInTheDocument();

    failCancelled = false;
    fireEvent.click(
      within(cancelledCard).getByRole("button", { name: ar.common.retry }),
    );

    expect(await within(cancelledCard).findByText("5")).toBeInTheDocument();
  });

  it("shows an empty state when there are no upcoming confirmed appointments", async () => {
    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    vi.mocked(fetchAllAdminDoctors).mockResolvedValue([makeDoctor("1", true)]);
    vi.mocked(fetchAdminAppointments).mockImplementation(
      async (filters: AdminAppointmentFilters = {}) => {
        if (filters.pageSize === 1) {
          return { items: [], total: 0, page: 1, pageSize: 1 };
        }
        return {
          items: [makeAppointment("OLD00001", "مريض قديم", pastIso)],
          total: 1,
          page: 1,
          pageSize: 20,
        };
      },
    );

    renderDashboard();

    const nextCard = findCardByHeading(
      ar.admin.dashboard.nextAppointmentsTitle,
    );
    expect(
      await within(nextCard).findByText(
        ar.admin.dashboard.nextAppointmentsEmptyTitle,
      ),
    ).toBeInTheDocument();
    expect(
      within(nextCard).getByText(
        ar.admin.dashboard.nextAppointmentsEmptyDescription,
      ),
    ).toBeInTheDocument();
  });
});
