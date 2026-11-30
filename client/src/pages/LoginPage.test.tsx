import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { UserRole } from "../api/types";
import { AuthProvider } from "../context/AuthContext";
import LoginPage from "./LoginPage";

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("LoginPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows inline client validation errors and skips login request when invalid", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input).includes("/auth/me")) {
        return Promise.resolve(jsonResponse({ user: null }, 401));
      }
      return Promise.resolve(jsonResponse({}));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderLogin();

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
      target: { value: "not-an-email" },
    });
    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));

    expect(
      await screen.findByText("البريد الإلكتروني غير صحيح"),
    ).toBeInTheDocument();
    expect(screen.getByText("كلمة المرور مطلوبة")).toBeInTheDocument();

    const loginCalls = fetchMock.mock.calls.filter(([input]) =>
      String(input).includes("/auth/login"),
    );
    expect(loginCalls).toHaveLength(0);
  });

  it("maps server field errors and credential error alert on failed login", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return Promise.resolve(jsonResponse({ user: null }, 401));
      }
      return Promise.resolve(
        jsonResponse(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "بيانات غير مكتملة",
              fields: { email: "خطأ من الخادم في البريد" },
            },
          },
          400,
        ),
      );
    }) as typeof fetch;

    renderLogin();

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
      target: { value: "patient@example.com" },
    });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), {
      target: { value: "Password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));

    expect(
      await screen.findByText("خطأ من الخادم في البريد"),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("بيانات غير مكتملة");
  });

  it.each<[UserRole, string]>([
    ["patient", "/my-appointments"],
    ["doctor", "/doctor/appointments"],
    ["employee", "/employee/appointments"],
    ["admin", "/admin/doctors"],
  ])("redirects %s user to %s after login", async (role, expectedPath) => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return Promise.resolve(jsonResponse({ user: null }, 401));
      }
      return Promise.resolve(
        jsonResponse({
          user: {
            id: "user-1",
            name: "مستخدم تجريبي",
            email: "user@example.com",
            role,
          },
        }),
      );
    }) as typeof fetch;

    renderLogin();

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), {
      target: { value: "Password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        expectedPath,
      );
    });
  });
});
