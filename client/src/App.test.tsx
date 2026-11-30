import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "./App";

describe("App", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renders the home page inside the shared layout", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          specialties: [],
          areas: [],
          items: [],
          total: 0,
          page: 1,
          pageSize: 3,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        name: /احجز موعدك مع أفضل الأطباء بسهولة/,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("لا توجد تخصصات أو مناطق متاحة حالياً"),
    ).toBeInTheDocument();
  });

  it("renders placeholder pages for upcoming routes", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: null }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/my-records"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "سجلي الطبي" }),
    ).toBeInTheDocument();
  });

  it.each<[string, string]>([
    ["/login", "تسجيل الدخول"],
    ["/register", "إنشاء حساب مريض جديد"],
    ["/lookup", "الاستعلام عن الحجز"],
  ])("renders %s page inside AppRoutes", async (path, heading) => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: null }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: heading }),
    ).toBeInTheDocument();
  });
});
