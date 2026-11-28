import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import DoctorsPage from "./DoctorsPage";

function LocationMonitor() {
  const location = useLocation();
  return <div data-testid="current-search">{location.search}</div>;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("DoctorsPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("loads results from URL query params, renders active chips, and updates sort", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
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
              nameAr: "د. ياسر علي",
              titleAr: "استشاري أطفال",
              specialty: { id: "spec-1", nameAr: "أطفال" },
              area: { id: "area-1", nameAr: "مدينة نصر" },
              yearsOfExperience: 12,
              rating: 4.9,
              reviewCount: 95,
              consultationFee: 400,
              clinicName: "مركز النيل",
              clinicAddress: "شارع عباس العقاد",
              workingHoursLabel: "14:00 - 20:00",
              nextAvailableSlot: "2026-11-29T12:00:00.000Z",
              imageUrl: null,
            },
          ],
          total: 1,
          page: 1,
          pageSize: 10,
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter
        initialEntries={["/doctors?specialtyId=spec-1&sort=earliest"]}
      >
        <Routes>
          <Route
            path="/doctors"
            element={
              <>
                <DoctorsPage />
                <LocationMonitor />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("د. ياسر علي")).toBeInTheDocument();
    expect(screen.getByText("تم العثور على طبيب واحد")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /إزالة الفلتر: أطفال/ }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "الأعلى تقييماً" }));

    await waitFor(() => {
      expect(screen.getByTestId("current-search")).toHaveTextContent(
        "sort=rating",
      );
    });
    expect(
      requestedUrls.some(
        (url) => url.includes("/doctors?") && url.includes("sort=rating"),
      ),
    ).toBe(true);
  });

  it("shows empty state and resets filters", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(
          jsonResponse({
            specialties: [{ id: "spec-1", nameAr: "عيون" }],
            areas: [{ id: "area-1", nameAr: "الدقي" }],
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 10 }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/doctors?specialtyId=spec-1"]}>
        <Routes>
          <Route
            path="/doctors"
            element={
              <>
                <DoctorsPage />
                <LocationMonitor />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("لم نجد أطباء مطابقين لبحثك"),
    ).toBeInTheDocument();
    const resetButtons = screen.getAllByRole("button", {
      name: "إعادة ضبط الفلاتر",
    });
    fireEvent.click(resetButtons[resetButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByTestId("current-search")).toHaveTextContent("");
    });
  });
});
