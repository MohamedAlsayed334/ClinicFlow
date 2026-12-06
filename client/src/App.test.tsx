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

  it("renders the patient records page for an authenticated patient", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                id: "user-1",
                name: "منى علي",
                email: "mona@example.com",
                role: "patient",
              },
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          ),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ records: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/my-records"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "سجلي الطبي" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "لا توجد زيارات سابقة" }),
    ).toBeInTheDocument();
  });

  it("redirects a signed-out visitor from a patient route to login", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED" } }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/my-appointments"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "تسجيل الدخول" }),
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

  it("scrolls to top on route navigation", async () => {
    const scrollSpy = vi.spyOn(window, "scrollTo");
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: null }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/doctors?specialtyId=spec-1"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(scrollSpy).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: "instant",
    });
    scrollSpy.mockRestore();
  });
});
