import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { AuthUser } from "../api/types";
import { AuthContext, type AuthContextValue } from "../context/useAuth";
import { RequireRole } from "./RequireRole";

const PATIENT: AuthUser = {
  id: "user-1",
  name: "منى علي",
  email: "mona@example.com",
  role: "patient",
};

const EMPLOYEE: AuthUser = {
  id: "user-2",
  name: "سامي فؤاد",
  email: "employee@example.com",
  role: "employee",
};

function authValue(user: AuthUser | null, loading = false): AuthContextValue {
  const requireUser = async (): Promise<AuthUser> => {
    if (!user) {
      throw new Error("No authenticated user in test context");
    }
    return user;
  };

  return {
    user,
    loading,
    login: requireUser,
    register: requireUser,
    logout: async () => undefined,
    setUser: () => undefined,
  };
}

function renderGuard(user: AuthUser | null, loading = false) {
  return render(
    <AuthContext.Provider value={authValue(user, loading)}>
      <MemoryRouter initialEntries={["/my-appointments"]}>
        <Routes>
          <Route path="/login" element={<h1>تسجيل الدخول</h1>} />
          <Route
            path="/employee/appointments"
            element={<h1>مكتب الاستقبال</h1>}
          />
          <Route
            path="/my-appointments"
            element={
              <RequireRole allowed={["patient"]}>
                <h1>محتوى المريض</h1>
              </RequireRole>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("RequireRole", () => {
  it("sends signed-out visitors to the login page", () => {
    renderGuard(null);
    expect(
      screen.getByRole("heading", { name: "تسجيل الدخول" }),
    ).toBeInTheDocument();
  });

  it("redirects a signed-in user whose role is not allowed", () => {
    renderGuard(EMPLOYEE);
    expect(
      screen.getByRole("heading", { name: "مكتب الاستقبال" }),
    ).toBeInTheDocument();
  });

  it("renders the protected content for an allowed role", () => {
    renderGuard(PATIENT);
    expect(
      screen.getByRole("heading", { name: "محتوى المريض" }),
    ).toBeInTheDocument();
  });

  it("shows a loading indicator while the session is being restored", () => {
    renderGuard(null, true);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "تسجيل الدخول" }),
    ).not.toBeInTheDocument();
  });
});
