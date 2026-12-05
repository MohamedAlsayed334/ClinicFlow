import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import HomePage from "./HomePage";

function LocationDisplay() {
  const location = useLocation();
  return (
    <div data-testid="location-display">
      {location.pathname}
      {location.search}
    </div>
  );
}

const METADATA_PAYLOAD = {
  specialties: [
    { id: "spec-1", nameAr: "أطفال" },
    { id: "spec-2", nameAr: "أسنان" },
  ],
  areas: [
    { id: "area-1", nameAr: "مدينة نصر" },
    { id: "area-2", nameAr: "المعادي" },
  ],
};

const DOCTORS_PAYLOAD = {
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
      nextAvailableSlot: "2026-12-06T08:00:00.000Z",
    },
  ],
  total: 1,
  page: 1,
  pageSize: 3,
};

describe("HomePage search form", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/metadata")) {
        return Promise.resolve(
          new Response(JSON.stringify(METADATA_PAYLOAD), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.includes("/doctors")) {
        return Promise.resolve(
          new Response(JSON.stringify(DOCTORS_PAYLOAD), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads metadata dropdowns and navigates to /doctors with selected filters", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/doctors" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    const specialtySelect = screen.getByLabelText(
      "التخصص",
    ) as HTMLSelectElement;
    const areaSelect = screen.getByLabelText("المنطقة") as HTMLSelectElement;

    await waitFor(() => {
      expect(screen.getAllByRole("option", { name: "أطفال" }).length).toBe(1);
    });

    fireEvent.change(specialtySelect, { target: { value: "spec-1" } });
    fireEvent.change(areaSelect, { target: { value: "area-1" } });
    fireEvent.click(screen.getByRole("button", { name: "ابحث الآن" }));

    await waitFor(() => {
      expect(screen.getByTestId("location-display")).toHaveTextContent(
        "/doctors?specialtyId=spec-1&areaId=area-1",
      );
    });
  });

  it("navigates to /doctors when clicking a popular specialty chip", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/doctors" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "أسنان" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "أسنان" }));

    await waitFor(() => {
      expect(screen.getByTestId("location-display")).toHaveTextContent(
        "/doctors?specialtyId=spec-2",
      );
    });
  });
});
