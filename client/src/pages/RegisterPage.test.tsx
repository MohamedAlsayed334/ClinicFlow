import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { UserRole } from "../api/types";
import { AuthProvider } from "../context/AuthContext";
import RegisterPage from "./RegisterPage";

interface RegisterEntry {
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

function renderRegister(initialEntry: string | RegisterEntry = "/register") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function mockRegisterSuccess() {
  globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return Promise.resolve(jsonResponse({ user: null }, 401));
    }
    return Promise.resolve(
      jsonResponse(
        {
          user: {
            id: "pat-1",
            name: "سارة محمود",
            email: "sara@example.com",
            role: "patient",
          },
        },
        201,
      ),
    );
  }) as typeof fetch;
}

function submitRegister() {
  fireEvent.change(screen.getByLabelText("الاسم بالكامل"), {
    target: { value: "سارة محمود" },
  });
  fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
    target: { value: "sara@example.com" },
  });
  fireEvent.change(screen.getByLabelText("كلمة المرور"), {
    target: { value: "Secret123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "إنشاء الحساب" }));
}

describe("RegisterPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("validates name, email, and password client-side before submitting", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      requestedUrls.push(String(input));
      return Promise.resolve(jsonResponse({ user: null }, 401));
    }) as typeof fetch;

    renderRegister();

    fireEvent.change(screen.getByLabelText("الاسم بالكامل"), {
      target: { value: "أح" },
    });
    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
      target: { value: "bad-email" },
    });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "إنشاء الحساب" }));

    expect(
      await screen.findByText("الاسم يجب أن يكون بين 3 و60 حرفاً"),
    ).toBeInTheDocument();
    expect(screen.getByText("البريد الإلكتروني غير صحيح")).toBeInTheDocument();
    expect(
      screen.getByText("كلمة المرور يجب أن تكون 8 أحرف على الأقل"),
    ).toBeInTheDocument();

    const registerCalls = requestedUrls.filter((url) =>
      url.includes("/auth/register"),
    );
    expect(registerCalls).toHaveLength(0);
  });

  it("maps server field and conflict errors and redirects patient to /my-appointments on success", async () => {
    let attempt = 0;
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return Promise.resolve(jsonResponse({ user: null }, 401));
      }
      attempt += 1;
      if (attempt === 1) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "EMAIL_TAKEN",
                message: "البريد الإلكتروني مستخدم بالفعل",
                fields: { email: "مسجل مسبقاً" },
              },
            },
            409,
          ),
        );
      }
      return Promise.resolve(
        jsonResponse(
          {
            user: {
              id: "pat-1",
              name: "سارة محمود",
              email: "sara@example.com",
              role: "patient",
            },
          },
          201,
        ),
      );
    }) as typeof fetch;

    renderRegister();

    submitRegister();

    expect(await screen.findByText("مسجل مسبقاً")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "البريد الإلكتروني مستخدم بالفعل",
    );

    fireEvent.click(screen.getByRole("button", { name: "إنشاء الحساب" }));

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        "/my-appointments",
      );
    });
  });

  it("sends a patient back to the return path with search and hash", async () => {
    mockRegisterSuccess();

    renderRegister({
      pathname: "/register",
      state: { from: "/doctors/doc-1?tab=slots#booking" },
    });

    submitRegister();

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        "/doctors/doc-1?tab=slots#booking",
      );
    });
  });

  it.each(["https://evil.example", "//evil.example", "/login", "/register"])(
    "falls back for unsafe patient return path %s",
    async (from) => {
      mockRegisterSuccess();

      renderRegister({ pathname: "/register", state: { from } });

      submitRegister();

      await waitFor(() => {
        expect(screen.getByTestId("current-path")).toHaveTextContent(
          "/my-appointments",
        );
      });
    },
  );

  it("honours the return path when an authenticated patient opens the register page", async () => {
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

    renderRegister({
      pathname: "/register",
      state: { from: "/lookup?code=K7M9P2X4#result" },
    });

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent(
        "/lookup?code=K7M9P2X4#result",
      );
    });
  });

  it.each<[UserRole, string]>([
    ["doctor", "/doctor/appointments"],
    ["employee", "/employee/appointments"],
    ["admin", "/admin/doctors"],
  ])(
    "ignores a return path for an authenticated %s user",
    async (role, expectedPath) => {
      globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/auth/me")) {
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
        }
        return Promise.resolve(jsonResponse({}));
      }) as typeof fetch;

      renderRegister({ pathname: "/register", state: { from: "/lookup" } });

      await waitFor(() => {
        expect(screen.getByTestId("current-path")).toHaveTextContent(
          expectedPath,
        );
      });
    },
  );
});
