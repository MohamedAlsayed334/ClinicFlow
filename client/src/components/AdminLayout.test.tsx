import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { AuthUser } from "../api/types";
import { ar } from "../content/ar";
import { AuthContext, type AuthContextValue } from "../context/useAuth";
import { AdminLayout } from "./AdminLayout";

const ADMIN: AuthUser = {
  id: "admin-1",
  name: "إدارة طبّي",
  email: "admin@example.com",
  role: "admin",
};

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-display">{location.pathname}</div>;
}

function renderAdminLayout(
  initialPath: string,
  logoutMock: () => Promise<void> = vi.fn().mockResolvedValue(undefined),
) {
  const value: AuthContextValue = {
    user: ADMIN,
    loading: false,
    login: async () => ADMIN,
    register: async () => ADMIN,
    logout: logoutMock,
    setUser: () => undefined,
  };

  return {
    logoutMock,
    ...render(
      <MemoryRouter initialEntries={[initialPath]}>
        <AuthContext.Provider value={value}>
          <Routes>
            <Route path="/" element={<LocationDisplay />} />
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<div>dashboard-view</div>} />
              <Route path="/admin/doctors" element={<div>doctors-view</div>} />
              <Route
                path="/admin/doctors/new"
                element={<div>new-doctor-view</div>}
              />
              <Route
                path="/admin/appointments"
                element={<div>appointments-view</div>}
              />
              <Route
                path="/admin/reception"
                element={<div>reception-view</div>}
              />
            </Route>
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    ),
  };
}

describe("AdminLayout", () => {
  it("highlights the dashboard link on /admin and shows admin identity", () => {
    renderAdminLayout("/admin");

    const dashboardLink = screen.getByRole("link", {
      name: ar.admin.nav.dashboard,
    });
    const doctorsLink = screen.getByRole("link", {
      name: ar.admin.nav.doctors,
    });
    const publicSiteLink = screen.getByRole("link", {
      name: ar.admin.nav.publicSite,
    });

    expect(dashboardLink).toHaveAttribute("aria-current", "page");
    expect(dashboardLink).toHaveClass("cf-admin-nav-link--active");
    expect(doctorsLink).not.toHaveAttribute("aria-current", "page");
    expect(publicSiteLink).toHaveAttribute("href", "/");
    expect(screen.getByText(ADMIN.name)).toBeInTheDocument();
    expect(screen.getByText(ar.admin.roleLabel)).toBeInTheDocument();
  });

  it("keeps the doctors link active on nested doctor routes", () => {
    renderAdminLayout("/admin/doctors/new");

    const dashboardLink = screen.getByRole("link", {
      name: ar.admin.nav.dashboard,
    });
    const doctorsLink = screen.getByRole("link", {
      name: ar.admin.nav.doctors,
    });

    expect(doctorsLink).toHaveAttribute("aria-current", "page");
    expect(doctorsLink).toHaveClass("cf-admin-nav-link--active");
    expect(dashboardLink).not.toHaveAttribute("aria-current", "page");
  });

  it("targets the admin reception route and marks it active there", () => {
    renderAdminLayout("/admin/reception");

    const receptionLink = screen.getByRole("link", {
      name: ar.admin.nav.employeeDesk,
    });

    expect(receptionLink).toHaveAttribute("href", "/admin/reception");
    expect(receptionLink).toHaveAttribute("aria-current", "page");
    expect(receptionLink).toHaveClass("cf-admin-nav-link--active");
  });

  it("toggles the mobile navigation button", () => {
    renderAdminLayout("/admin");

    const openButton = screen.getByRole("button", { name: ar.nav.openMenu });
    expect(openButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(openButton);

    const closeButton = screen.getByRole("button", { name: ar.nav.closeMenu });
    expect(closeButton).toHaveAttribute("aria-expanded", "true");
  });

  it("logs out and returns to the public site", async () => {
    const logoutMock = vi.fn().mockResolvedValue(undefined);
    renderAdminLayout("/admin/doctors", logoutMock);

    fireEvent.click(screen.getByRole("button", { name: ar.auth.logoutButton }));

    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByTestId("location-display")).toHaveTextContent(
      "/",
    );
  });
});
