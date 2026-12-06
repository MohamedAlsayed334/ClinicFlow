import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { User } from "../api";
import type { AuthContextValue } from "../context/authContextValue";
import { AuthContext } from "../context/authContextValue";
import { RequireAdmin, RequireAuth } from "./RouteGuards";

const PATIENT: User = {
  id: "user-1",
  name: "أحمد محمد",
  email: "patient@example.com",
  role: "patient",
};

const ADMIN: User = {
  id: "user-2",
  name: "إدارة طبّي",
  email: "admin@example.com",
  role: "admin",
};

function renderGuardedRoute(path: string, user: User | null) {
  const value: AuthContextValue = {
    user,
    isLoading: false,
    me: async () => user,
    login: async () => user ?? PATIENT,
    register: async () => user ?? PATIENT,
    logout: async () => undefined,
  };

  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={value}>
        <Routes>
          <Route path="/login" element={<div>login-page</div>} />
          <Route element={<RequireAuth />}>
            <Route
              path="/my-appointments"
              element={<div>my-appointments-page</div>}
            />
          </Route>
          <Route element={<RequireAdmin />}>
            <Route
              path="/admin/doctors"
              element={<div>admin-doctors-page</div>}
            />
          </Route>
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("RouteGuards", () => {
  it("redirects a guest from a protected patient route to login", () => {
    renderGuardedRoute("/my-appointments", null);
    expect(screen.getByText("login-page")).toBeInTheDocument();
  });

  it("redirects a guest from an admin route to login", () => {
    renderGuardedRoute("/admin/doctors", null);
    expect(screen.getByText("login-page")).toBeInTheDocument();
  });

  it("allows a patient into the patient area", () => {
    renderGuardedRoute("/my-appointments", PATIENT);
    expect(screen.getByText("my-appointments-page")).toBeInTheDocument();
  });

  it("blocks a patient from the admin area", () => {
    renderGuardedRoute("/admin/doctors", PATIENT);
    expect(
      screen.getByRole("heading", { name: "غير مصرح بالوصول" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("ليس لديك صلاحية للوصول إلى هذه الصفحة"),
    ).toBeInTheDocument();
  });

  it("allows an admin into the admin area", () => {
    renderGuardedRoute("/admin/doctors", ADMIN);
    expect(screen.getByText("admin-doctors-page")).toBeInTheDocument();
  });
});
