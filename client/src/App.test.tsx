import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "./App";
import { AuthProvider } from "./context/AuthProvider";

describe("App", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "UNAUTHENTICATED", message: "يرجى تسجيل الدخول أولاً" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the home placeholder inside the layout with header and footer", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "الصفحة الرئيسية" }),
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

  it("renders the lookup placeholder route", async () => {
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
});
