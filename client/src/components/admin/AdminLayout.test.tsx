import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { User } from "../../api";
import { ar } from "../../content/ar";
import {
  AuthContext,
  type AuthContextValue,
} from "../../context/authContextValue";
import { AdminLayout } from "./AdminLayout";

const ADMIN: User = {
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
    isLoading: false,
    me: async () => ADMIN,
    login: async () => ADMIN,
    register: async () => ADMIN,
    logout: logoutMock,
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
            </Route>
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    ),
  };
}

describe("AdminLayout", () => {
  it("highlights the dashboard link on /admin and shows admin identity and public site link", () => {
    renderAdminLayout("/admin");

    const dashboardLink = screen.getByRole("link", {
      name: ar.admin.nav.dashboard,
    });
    const doctorsLink = screen.getByRole("link", {
      name: ar.admin.nav.doctors,
    });
    const appointmentsLink = screen.getByRole("link", {
      name: ar.admin.nav.appointments,
    });
    const publicSiteLink = screen.getByRole("link", {
      name: ar.admin.nav.publicSite,
    });

    expect(dashboardLink).toHaveAttribute("aria-current", "page");
    expect(dashboardLink).toHaveClass("cf-admin-nav-link--active");
    expect(doctorsLink).not.toHaveAttribute("aria-current", "page");
    expect(appointmentsLink).not.toHaveAttribute("aria-current", "page");
    expect(publicSiteLink).toHaveAttribute("href", "/");
    expect(screen.getByText(ADMIN.name)).toBeInTheDocument();
  });

  it("highlights the doctors link on nested doctor routes", () => {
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

  it("highlights the appointments link on /admin/appointments", () => {
    renderAdminLayout("/admin/appointments");

    const appointmentsLink = screen.getByRole("link", {
      name: ar.admin.nav.appointments,
    });
    expect(appointmentsLink).toHaveAttribute("aria-current", "page");
    expect(appointmentsLink).toHaveClass("cf-admin-nav-link--active");
  });

  it("toggles the mobile navigation menu button", () => {
    renderAdminLayout("/admin");

    const toggleButton = screen.getByRole("button", { name: ar.nav.openMenu });
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggleButton);

    const closeButton = screen.getByRole("button", { name: ar.nav.closeMenu });
    expect(closeButton).toHaveAttribute("aria-expanded", "true");
  });

  it("calls logout and navigates back to the public site", async () => {
    const logoutMock = vi.fn().mockResolvedValue(undefined);
    renderAdminLayout("/admin/doctors", logoutMock);

    fireEvent.click(screen.getByRole("button", { name: ar.nav.logout }));

    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByTestId("location-display")).toHaveTextContent(
      "/",
    );
  });
});
