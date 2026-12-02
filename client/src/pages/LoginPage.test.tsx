import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { UserRole } from "../api/types";
import { AuthProvider } from "../context/AuthContext";
import LoginPage from "./LoginPage";

interface LoginEntry {
  pathname: string;
  state?: { from?: unknown };
}

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="current-path">
      {`${location.pathname}${location.search}${location.hash}`}
    </div>
  );
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderLogin(initialEntry: string | LoginEntry = "/login") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function mockLoginAs(role: UserRole) {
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
}

function submitLogin(email = "user@example.com") {
  fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("كلمة المرور"), {
    target: { value: "Password123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));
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
  ])(
    "redirects %s user to %s after login without a return path",
    async (role, expectedPath) => {
      mockLoginAs(role);

      renderLogin();

      submitLogin();

      await waitFor(() => {
        expect(screen.getByTestId("current-path")).toHaveTextContent(
          expectedPath,
        );
      });
    },
  );

  it.each<[UserRole, string]>([
    ["doctor", "/doctor/appointments"],
    ["employee", "/employee/appointments"],
    ["admin", "/admin/doctors"],
  ])("ignores a return path for %s users", async (role, expectedPath) => {
    mockLoginAs(role);

    renderLogin({ pathname: "/login", state: { from: "/lookup" } });

    submitLogin();

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        expectedPath,
      );
    });
  });

  it("sends a patient back to the return path with search and hash", async () => {
    mockLoginAs("patient");

    renderLogin({
      pathname: "/login",
      state: { from: "/doctors/doc-1?tab=slots#booking" },
    });

    submitLogin();

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        "/doctors/doc-1?tab=slots#booking",
      );
    });
  });

  it("sends a patient back to a location-like return path", async () => {
    mockLoginAs("patient");

    renderLogin({
      pathname: "/login",
      state: {
        from: { pathname: "/doctors", search: "?area=nasr-city", hash: "#top" },
      },
    });

    submitLogin();

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        "/doctors?area=nasr-city#top",
      );
    });
  });

  it.each(["https://evil.example", "//evil.example", "/login", "/register"])(
    "falls back for unsafe patient return path %s",
    async (from) => {
      mockLoginAs("patient");

      renderLogin({ pathname: "/login", state: { from } });

      submitLogin();

      await waitFor(() => {
        expect(screen.getByTestId("current-path")).toHaveTextContent(
          "/my-appointments",
        );
      });
    },
  );

  it("honours the return path when an authenticated patient opens the login page", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return Promise.resolve(
          jsonResponse({
            user: {
              id: "pat-1",
              name: "سارة محمود",
              email: "sara@example.com",
              role: "patient",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;

    renderLogin({
      pathname: "/login",
      state: { from: "/lookup?code=K7M9P2X4#result" },
    });

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        "/lookup?code=K7M9P2X4#result",
      );
    });
  });
});
