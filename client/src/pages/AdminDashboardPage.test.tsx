import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  getAdminMetrics,
  listAdminAppointments,
  listAdminDoctors,
} from "../api/adminApi";
import type {
  AdminAppointmentDto,
  AdminAppointmentsQuery,
  AdminDoctorDto,
  AuthUser,
} from "../api/types";
import { ar } from "../content/ar";
import { AuthContext, type AuthContextValue } from "../context/useAuth";
import AdminDashboardPage from "./AdminDashboardPage";

vi.mock("../api/adminApi", () => ({
  listAdminDoctors: vi.fn(),
  listAdminAppointments: vi.fn(),
  getAdminMetrics: vi.fn(),
}));

const ADMIN: AuthUser = {
  id: "admin-1",
  name: "إدارة طبّي",
  email: "admin@example.com",
  role: "admin",
};

function makeDoctor(id: string, isActive: boolean): AdminDoctorDto {
  return {
    id,
    nameAr: `د. طبيب ${id}`,
    titleAr: "أخصائي باطنة",
    specialty: { id: "spec-1", nameAr: "باطنة" },
    yearsOfExperience: 7,
    bioAr: "",
    servicesAr: [],
    languagesAr: [],
    consultationFee: 300,
    imageUrl: null,
    weeklySchedule: [{ dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }],
    timeOff: [],
    isActive,
    hasAccount: true,
    createdAt: "2026-12-01T10:00:00.000Z",
  };
}

function makeAppointment(
  code: string,
  patientName: string,
  startsAt: string,
): AdminAppointmentDto {
  return {
    id: `appointment-${code}`,
    code,
    doctor: {
      id: "doc-1",
      nameAr: "د. مريم أحمد",
      clinicName: "عيادة طبّي",
      clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
    },
    patientName,
    patientPhone: "01012345678",
    patientUserId: null,
    startsAt,
    endsAt: startsAt,
    status: "confirmed",
    paymentMethod: "cash",
    paymentStatus: "pending",
    checkedInAt: null,
    cancelledAt: null,
    cancelledBy: null,
    canCancel: true,
  };
}

function renderDashboard() {
  const value: AuthContextValue = {
    user: ADMIN,
    loading: false,
    login: async () => ADMIN,
    register: async () => ADMIN,
    logout: async () => undefined,
    setUser: () => undefined,
  };

  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthContext.Provider value={value}>
        <AdminDashboardPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

function getStatCardText(title: string): string {
  const heading = screen.getByRole("heading", { name: title });
  const card = heading.closest(".cf-surface-card");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`Stat card not found for: ${title}`);
  }
  return card.textContent ?? "";
}

const METRICS = {
  today: {
    date: "2026-12-09",
    perDoctor: [
      {
        doctorId: "d1",
        nameAr: "د. أحمد",
        clinicName: "عيادة طبّي",
        clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
        total: 2,
        confirmed: 1,
        cancelled: 0,
        noShow: 1,
        checkedIn: 1,
      },
    ],
    totals: {
      appointments: 2,
      confirmed: 1,
      cancelled: 0,
      noShow: 1,
      checkedIn: 1,
    },
  },
  collectionsToday: {
    date: "2026-12-09",
    cashPaid: 200,
    onlinePaid: 150,
    refunds: 50,
    net: 300,
  },
  last30Days: {
    from: "2026-11-10",
    to: "2026-12-09",
    totals: { appointments: 10, attended: 7, cancelled: 2, noShow: 1 },
    attendanceRate: 70,
    cancellationRate: 20,
    noShowRate: 10,
  },
};

describe("AdminDashboardPage", () => {
  beforeEach(() => {
    vi.mocked(listAdminDoctors).mockReset();
    vi.mocked(listAdminAppointments).mockReset();
    vi.mocked(getAdminMetrics).mockReset();
    vi.mocked(getAdminMetrics).mockResolvedValue(METRICS);
  });

  it("shows KPI totals and the 5 nearest upcoming appointments", async () => {
    const now = Date.now();
    const futureIso = (hours: number) =>
      new Date(now + hours * 60 * 60 * 1000).toISOString();

    vi.mocked(listAdminDoctors).mockResolvedValue({
      doctors: [
        makeDoctor("1", true),
        makeDoctor("2", true),
        makeDoctor("3", false),
      ],
    });

    const upcoming = [
      makeAppointment("N6", "مريض 6", futureIso(12)),
      makeAppointment("N5", "مريض 5", futureIso(10)),
      makeAppointment("N4", "مريض 4", futureIso(8)),
      makeAppointment("N3", "مريض 3", futureIso(6)),
      makeAppointment("N2", "مريض 2", futureIso(4)),
      makeAppointment("N1", "مريض 1", futureIso(2)),
    ];

    vi.mocked(listAdminAppointments).mockImplementation(
      async (query: AdminAppointmentsQuery = {}) => {
        if (query.status === "cancelled") {
          return { items: [], total: 3, page: 1, pageSize: 1 };
        }
        if (query.from && query.pageSize === 100) {
          return {
            items: upcoming,
            total: upcoming.length,
            page: 1,
            pageSize: 100,
          };
        }
        if (query.from) {
          return { items: [], total: 6, page: 1, pageSize: 1 };
        }
        return { items: [], total: 12, page: 1, pageSize: 1 };
      },
    );

    renderDashboard();

    expect(
      await screen.findByRole("heading", {
        name: `${ar.admin.dashboard.greetingPrefix} ${ADMIN.name}`,
      }),
    ).toBeInTheDocument();

    await screen.findByText(/مريض 1/);

    expect(getStatCardText(ar.admin.dashboard.totalDoctorsLabel)).toContain(
      "3",
    );
    expect(getStatCardText(ar.admin.dashboard.activeDoctorsLabel)).toContain(
      "2",
    );
    expect(
      getStatCardText(ar.admin.dashboard.upcomingConfirmedLabel),
    ).toContain("6");
    expect(getStatCardText(ar.admin.dashboard.allConfirmedLabel)).toContain(
      "12",
    );
    expect(getStatCardText(ar.admin.dashboard.cancelledLabel)).toContain("3");

    expect(getStatCardText(ar.admin.dashboard.collectionsTodayLabel)).toContain(
      "300 EGP",
    );
    expect(getStatCardText(ar.admin.dashboard.refundsTodayLabel)).toContain(
      "50 EGP",
    );
    expect(getStatCardText(ar.admin.dashboard.attendanceRateLabel)).toContain(
      "70%",
    );

    expect(await screen.findByText("د. أحمد")).toBeInTheDocument();

    const list = screen.getByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent("مريض 1");
    expect(items[4]).toHaveTextContent("مريض 5");
  });

  it("shows an empty state when there are no upcoming appointments", async () => {
    vi.mocked(listAdminDoctors).mockResolvedValue({ doctors: [] });
    vi.mocked(listAdminAppointments).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 1,
    });
    vi.mocked(getAdminMetrics).mockResolvedValue({
      ...METRICS,
      today: {
        ...METRICS.today,
        perDoctor: [],
        totals: {
          appointments: 0,
          confirmed: 0,
          cancelled: 0,
          noShow: 0,
          checkedIn: 0,
        },
      },
      collectionsToday: {
        ...METRICS.collectionsToday,
        cashPaid: 0,
        onlinePaid: 0,
        refunds: 0,
        net: 0,
      },
    });

    renderDashboard();

    expect(
      await screen.findByText(ar.admin.dashboard.nextAppointmentsEmptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.dashboard.totalDoctorsEmpty),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.admin.dashboard.todayAppointmentsEmpty),
    ).toBeInTheDocument();
  });

  it("shows a retry action when the doctor summary fails", async () => {
    vi.mocked(listAdminDoctors).mockRejectedValue(new Error("تعذر التحميل"));
    vi.mocked(listAdminAppointments).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 1,
    });

    renderDashboard();

    const retryButtons = await screen.findAllByRole("button", {
      name: ar.common.retry,
    });
    expect(retryButtons.length).toBeGreaterThan(0);
  });
});
