import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import HomePage from "./HomePage";

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location-display">{`${location.pathname}${location.search}`}</div>
  );
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("HomePage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows loading state then renders specialties, areas, and suggested doctors", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(
          jsonResponse({
            specialties: [{ id: "spec-1", nameAr: "أطفال" }],
            areas: [{ id: "area-1", nameAr: "مدينة نصر" }],
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({
          items: [
            {
              id: "doc-1",
              nameAr: "د. مريم أحمد",
              titleAr: "طبيبة أطفال",
              specialty: { id: "spec-1", nameAr: "أطفال" },
              area: { id: "area-1", nameAr: "مدينة نصر" },
              yearsOfExperience: 8,
              rating: 4.9,
              reviewCount: 120,
              consultationFee: 300,
              clinicName: "عيادة الشفاء",
              clinicAddress: "شارع مكرم عبيد",
              workingHoursLabel: "10:00 - 18:00",
              nextAvailableSlot: "2026-11-29T08:00:00.000Z",
              imageUrl: null,
            },
          ],
          total: 1,
          page: 1,
          pageSize: 3,
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    expect(await screen.findByText("د. مريم أحمد")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "أطفال" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "مدينة نصر" }),
    ).toBeInTheDocument();
  });

  it("submits search form and navigates to /doctors with selected query params", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(
          jsonResponse({
            specialties: [{ id: "spec-1", nameAr: "أطفال" }],
            areas: [{ id: "area-1", nameAr: "مدينة نصر" }],
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 3 }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/doctors" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("option", { name: "أطفال" });

    fireEvent.change(screen.getByLabelText("التخصص الطبي"), {
      target: { value: "spec-1" },
    });
    fireEvent.change(screen.getByLabelText("المنطقة"), {
      target: { value: "area-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "ابحث عن طبيب" }));

    expect(await screen.findByTestId("location-display")).toHaveTextContent(
      "/doctors?specialtyId=spec-1&areaId=area-1",
    );
  });

  it("shows empty state when metadata lists are empty", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(jsonResponse({ specialties: [], areas: [] }));
      }
      return Promise.resolve(
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 3 }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("لا توجد تخصصات أو مناطق متاحة حالياً"),
    ).toBeInTheDocument();
  });

  it("shows error state when metadata request fails and allows retry", async () => {
    let shouldFail = true;
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        if (shouldFail) {
          return Promise.resolve(
            jsonResponse(
              { error: { code: "SERVER_ERROR", message: "تعذر التحميل" } },
              500,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse({
            specialties: [{ id: "spec-1", nameAr: "عيون" }],
            areas: [{ id: "area-1", nameAr: "المعادي" }],
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 3 }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/"]}>
        <HomePage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("تعذر تحميل التخصصات والمناطق"),
    ).toBeInTheDocument();
    shouldFail = false;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "عيون" })).toBeInTheDocument();
    });
  });
});
