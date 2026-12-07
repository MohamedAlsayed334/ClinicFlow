import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { AppRoutes } from "./App";
import { ar } from "./content/ar";
import { AuthProvider } from "./context/AuthProvider";
import { saveStoredAppointment } from "./utils/bookingStorage";

function LocationProbe() {
  const location = useLocation();
  const from = (
    location.state as { from?: { pathname?: string; search?: string } } | null
  )?.from;
  return (
    <div
      data-testid="location-probe"
      data-pathname={location.pathname}
      data-from={from ? `${from.pathname ?? ""}${from.search ?? ""}` : ""}
    />
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("App", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(
        {
          error: { code: "UNAUTHENTICATED", message: "يرجى تسجيل الدخول أولاً" },
        },
        401,
      ),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the home page inside the layout with header and footer", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "رعايتك الصحية، أقرب وأسهل" }),
    ).toBeInTheDocument();
    expect(screen.getByText("طبّي")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "احجز موعدًا" }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getAllByRole("link", { name: "تسجيل الدخول" }).length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it("renders the lookup page route", async () => {
    render(
      <MemoryRouter initialEntries={["/lookup"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "الاستعلام عن حجز أو إلغاؤه" }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getAllByRole("link", { name: "تسجيل الدخول" }).length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it("clears the user and redirects to /login with original location on a 401 from an API call", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(
          jsonResponse({
            user: {
              id: "user-1",
              name: "أحمد محمد",
              email: "patient@example.com",
              role: "patient",
            },
          }),
        );
      }
      if (url.includes("/me/appointments")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: { code: "UNAUTHENTICATED", message: "انتهت الجلسة" },
            },
            401,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(
      <MemoryRouter initialEntries={["/my-appointments?view=upcoming"]}>
        <AuthProvider>
          <LocationProbe />
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("location-probe")).toHaveAttribute(
        "data-pathname",
        "/login",
      );
    });

    expect(screen.getByTestId("location-probe")).toHaveAttribute(
      "data-from",
      "/my-appointments?view=upcoming",
    );
    expect(
      screen.queryByRole("button", { name: ar.common.retry }),
    ).not.toBeInTheDocument();
  });

  it("re-fetches me() and updates the user when an admin route returns 403", async () => {
    let meCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        meCalls += 1;
        return Promise.resolve(
          jsonResponse({
            user: {
              id: "user-2",
              name: "سارة أحمد",
              email: "sara@example.com",
              role: meCalls === 1 ? "admin" : "patient",
            },
          }),
        );
      }
      if (url.includes("/admin/doctors")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: { code: "FORBIDDEN", message: "غير مصرح" },
            },
            403,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(
      <MemoryRouter initialEntries={["/admin/doctors"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: ar.errors.forbiddenTitle }),
    ).toBeInTheDocument();
    expect(meCalls).toBe(2);
  });

  it("renders the admin dashboard inside AdminLayout at /admin", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(
          jsonResponse({
            user: {
              id: "admin-1",
              name: "إدارة طبّي",
              email: "admin@example.com",
              role: "admin",
            },
          }),
        );
      }
      if (url.includes("/admin/doctors")) {
        return Promise.resolve(
          jsonResponse({ items: [], total: 0, page: 1, pageSize: 20 }),
        );
      }
      if (url.includes("/admin/appointments")) {
        return Promise.resolve(
          jsonResponse({ items: [], total: 0, page: 1, pageSize: 1 }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", {
        name: `${ar.admin.dashboard.greetingPrefix} إدارة طبّي`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: ar.admin.navLabel }),
    ).toBeInTheDocument();
  });

  it("clears user state, removes stored bookings, and navigates home even when logout fails", async () => {
    saveStoredAppointment({
      code: "AB12CD34",
      startsAt: "2026-12-10T10:00:00.000Z",
      endsAt: "2026-12-10T10:30:00.000Z",
      patientName: "أحمد محمد",
      patientPhone: "01012345678",
      doctor: {
        id: "doc-1",
        nameAr: "د. مريم أحمد",
        titleAr: "طبيبة أطفال",
        clinicName: "عيادة الشفاء",
        clinicAddress: "شارع مكرم عبيد",
        consultationFee: 300,
      },
    });
    sessionStorage.setItem("clinicflow_booking_EXTRA999", "{}");

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(
          jsonResponse({
            user: {
              id: "user-1",
              name: "أحمد محمد",
              email: "patient@example.com",
              role: "patient",
            },
          }),
        );
      }
      if (url.endsWith("/auth/logout")) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "SERVER_ERROR", message: "فشل" } },
            500,
          ),
        );
      }
      if (url.includes("/metadata")) {
        return Promise.resolve(jsonResponse({ specialties: [], areas: [] }));
      }
      if (url.includes("/doctors")) {
        return Promise.resolve(
          jsonResponse({ items: [], total: 0, page: 1, pageSize: 3 }),
        );
      }
      return Promise.resolve(jsonResponse({}));
    });

    render(
      <MemoryRouter initialEntries={["/lookup"]}>
        <AuthProvider>
          <LocationProbe />
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    const userMenuButton = await screen.findByRole("button", {
      name: ar.nav.accountMenu,
    });
    fireEvent.click(userMenuButton);

    fireEvent.click(screen.getByRole("menuitem", { name: ar.nav.logout }));

    await waitFor(() => {
      expect(screen.getByTestId("location-probe")).toHaveAttribute(
        "data-pathname",
        "/",
      );
    });

    expect(
      screen.getAllByRole("link", { name: ar.nav.login }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(sessionStorage.getItem("clinicflow_booking_AB12CD34")).toBeNull();
    expect(sessionStorage.getItem("clinicflow_booking_EXTRA999")).toBeNull();
  });
});
