import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { ApiError, getCurrentUser, loginUser } from "../api";
import type { User } from "../api/types";
import { AuthProvider } from "../context/AuthProvider";
import { ar } from "../content/ar";
import LoginPage from "./LoginPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(),
    loginUser: vi.fn(),
  };
});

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

function LocationDisplay() {
  const location = useLocation();
  return (
    <div data-testid="location-display">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderLogin(state?: unknown) {
  return render(
    <MemoryRouter
      initialEntries={[
        state === undefined ? "/login" : { pathname: "/login", state },
      ]}
    >
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function getField(label: string) {
  return screen.getByLabelText(label, { exact: false });
}

function fillCredentials() {
  fireEvent.change(getField(ar.auth.emailLabel), {
    target: { value: "patient@example.com" },
  });
  fireEvent.change(getField(ar.auth.passwordLabel), {
    target: { value: "password123" },
  });
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.mocked(getCurrentUser).mockRejectedValue(
      new ApiError(401, "UNAUTHENTICATED", "يرجى تسجيل الدخول أولاً"),
    );
    vi.mocked(loginUser).mockReset();
  });

  it("shows inline validation errors and does not call the API when fields are empty", () => {
    renderLogin();

    fireEvent.click(screen.getByRole("button", { name: ar.auth.loginButton }));

    expect(screen.getByText(ar.validation.invalidEmail)).toBeInTheDocument();
    expect(
      screen.getByText(ar.validation.passwordRequired),
    ).toBeInTheDocument();
    expect(loginUser).not.toHaveBeenCalled();
  });

  it("accepts a short non-empty password on the login form", async () => {
    vi.mocked(loginUser).mockResolvedValue({ user: PATIENT });
    renderLogin();

    fireEvent.change(getField(ar.auth.emailLabel), {
      target: { value: "patient@example.com" },
    });
    fireEvent.change(getField(ar.auth.passwordLabel), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: ar.auth.loginButton }));

    expect(await screen.findByText("/my-appointments")).toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledWith({
      email: "patient@example.com",
      password: "short",
    });
  });

  it("maps INVALID_CREDENTIALS to the Arabic credentials message", async () => {
    vi.mocked(loginUser).mockRejectedValue(
      new ApiError(
        401,
        "INVALID_CREDENTIALS",
        "البريد الإلكتروني أو كلمة المرور غير صحيحة",
      ),
    );
    renderLogin();

    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: ar.auth.loginButton }));

    expect(
      await screen.findByText(ar.auth.invalidCredentials),
    ).toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledWith({
      email: "patient@example.com",
      password: "password123",
    });
  });

  it("sends an admin to the admin dashboard after login", async () => {
    vi.mocked(loginUser).mockResolvedValue({ user: ADMIN });
    renderLogin();

    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: ar.auth.loginButton }));

    expect(await screen.findByText("/admin/doctors")).toBeInTheDocument();
  });

  it("returns a patient to the route they came from", async () => {
    vi.mocked(loginUser).mockResolvedValue({ user: PATIENT });
    renderLogin({
      from: { pathname: "/lookup", search: "?code=AB12CD34" },
    });

    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: ar.auth.loginButton }));

    expect(
      await screen.findByText("/lookup?code=AB12CD34"),
    ).toBeInTheDocument();
  });
});
