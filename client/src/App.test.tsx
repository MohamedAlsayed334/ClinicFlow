import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "./App";
import { ar } from "./content/ar";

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

  it.each<[string, string]>([
    ["/doctor/appointments", ar.doctorWorkspace.pageTitle],
    ["/doctor/patients/01012345678", ar.doctorWorkspace.patientFileTitle],
  ])("allows a doctor to access %s", async (path, heading) => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                id: "doctor-user-1",
                name: "د. كريم حسن",
                email: "karim@example.com",
                role: "doctor",
              },
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          ),
        );
      }
      if (url.includes("/doctor/patients/")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              patient: {
                id: "patient-1",
                name: "منى علي",
                phone: "01012345678",
              },
              appointments: [],
              visits: [],
              prescriptions: [],
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          ),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ today: [], upcoming: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: heading }),
    ).toBeInTheDocument();
  });

  it.each<[string | null, string, string]>([
    ["patient", "/doctor/appointments", ar.myAppointments.pageTitle],
    ["patient", "/doctor/patients/01012345678", ar.myAppointments.pageTitle],
    ["employee", "/doctor/appointments", ar.routes.employeeAppointmentsTitle],
    [
      "employee",
      "/doctor/patients/01012345678",
      ar.routes.employeeAppointmentsTitle,
    ],
    ["admin", "/doctor/appointments", ar.routes.adminDoctorsTitle],
    ["admin", "/doctor/patients/01012345678", ar.routes.adminDoctorsTitle],
    [null, "/doctor/appointments", ar.auth.loginTitle],
    [null, "/doctor/patients/01012345678", ar.auth.loginTitle],
  ])(
    "redirects a %s visitor away from the doctor workspace route %s",
    async (role, path, heading) => {
      globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/auth/me")) {
          if (role === null) {
            return Promise.resolve(
              new Response(
                JSON.stringify({ error: { code: "UNAUTHENTICATED" } }),
                {
                  status: 401,
                  headers: { "Content-Type": "application/json" },
                },
              ),
            );
          }
          return Promise.resolve(
            new Response(
              JSON.stringify({
                user: {
                  id: "user-1",
                  name: "مستخدم الاختبار",
                  email: "user@example.com",
                  role,
                },
              }),
              {
                status: 200,
                headers: { "Content-Type": "application/json" },
              },
            ),
          );
        }
        if (url.includes("/me/appointments")) {
          return Promise.resolve(
            new Response(JSON.stringify({ upcoming: [], past: [] }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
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
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>,
      );

      expect(
        await screen.findByRole("heading", { name: heading }),
      ).toBeInTheDocument();
    },
  );

  it.each(["employee", "admin"] as const)(
    "allows %s role to access /employee/appointments",
    async (role) => {
      globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/auth/me")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                user: {
                  id: "staff-1",
                  name: "موظف",
                  email: "staff@example.com",
                  role,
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
          new Response(JSON.stringify({ today: [], upcoming: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }) as typeof fetch;

      render(
        <MemoryRouter initialEntries={["/employee/appointments"]}>
          <AppRoutes />
        </MemoryRouter>,
      );

      expect(
        await screen.findByRole("heading", { name: "مكتب الاستقبال" }),
      ).toBeInTheDocument();
    },
  );

  it("redirects patient away from /employee/appointments", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                id: "patient-1",
                name: "منى",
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
        new Response(JSON.stringify({ upcoming: [], past: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/employee/appointments"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "مواعيدي" }),
    ).toBeInTheDocument();
  });
});

describe("Admin routes", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockSession(role: string | null) {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        if (role === null) {
          return Promise.resolve(
            new Response(
              JSON.stringify({ error: { code: "UNAUTHENTICATED" } }),
              {
                status: 401,
                headers: { "Content-Type": "application/json" },
              },
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                id: "user-1",
                name: "مستخدم الاختبار",
                email: "user@example.com",
                role,
              },
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          ),
        );
      }
      if (url.includes("/admin/doctors")) {
        return Promise.resolve(
          new Response(JSON.stringify({ doctors: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.includes("/admin/appointments")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ items: [], total: 0, page: 1, pageSize: 20 }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            specialties: [],
            areas: [],
            today: [],
            upcoming: [],
            past: [],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );
    }) as typeof fetch;
  }

  it.each<[string, string]>([
    ["/admin/doctors", ar.admin.doctorsPageTitle],
    ["/admin/appointments", ar.admin.appointmentsPageTitle],
    ["/admin/doctors/new", ar.admin.formTitleNew],
    ["/admin/reception", ar.employeeDesk.pageTitle],
  ])("allows an admin to open %s", async (path, heading) => {
    mockSession("admin");

    render(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: heading }),
    ).toBeInTheDocument();
  });

  it.each<[string | null, string]>([
    ["patient", ar.myAppointments.pageTitle],
    ["doctor", ar.doctorWorkspace.pageTitle],
    ["employee", ar.employeeDesk.pageTitle],
    [null, ar.auth.loginTitle],
  ])(
    "redirects a %s visitor away from the admin area",
    async (role, heading) => {
      mockSession(role);

      render(
        <MemoryRouter initialEntries={["/admin/doctors"]}>
          <AppRoutes />
        </MemoryRouter>,
      );

      expect(
        await screen.findByRole("heading", { name: heading }),
      ).toBeInTheDocument();
    },
  );
});
