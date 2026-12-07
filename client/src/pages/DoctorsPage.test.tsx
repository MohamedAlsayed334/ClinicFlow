import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DoctorsPage from "./DoctorsPage";

const METADATA_PAYLOAD = {
  specialties: [{ id: "spec-1", nameAr: "أطفال" }],
  areas: [{ id: "area-1", nameAr: "مدينة نصر" }],
};

const DOCTOR = {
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
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage(initialEntry = "/doctors") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <DoctorsPage />
    </MemoryRouter>,
  );
}

describe("DoctorsPage states", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the results when the request succeeds", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(jsonResponse(METADATA_PAYLOAD));
      }
      return Promise.resolve(
        jsonResponse({ items: [DOCTOR], total: 1, page: 1, pageSize: 10 }),
      );
    });

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "د. مريم أحمد" }),
    ).toBeInTheDocument();
  });

  it("shows the empty state when there are no doctors", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(jsonResponse(METADATA_PAYLOAD));
      }
      return Promise.resolve(
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 10 }),
      );
    });

    renderPage();

    expect(
      await screen.findByText("لا يوجد أطباء مطابقون لبحثك"),
    ).toBeInTheDocument();
  });

  it("shows the network message with a retry button and recovers on retry", async () => {
    let doctorCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(jsonResponse(METADATA_PAYLOAD));
      }
      doctorCalls += 1;
      if (doctorCalls === 1) {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      return Promise.resolve(
        jsonResponse({ items: [DOCTOR], total: 1, page: 1, pageSize: 10 }),
      );
    });

    renderPage();

    expect(
      await screen.findByText(
        "تعذر الاتصال بالخادم، يرجى التحقق من الاتصال والمحاولة مرة أخرى",
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));

    expect(
      await screen.findByRole("heading", { name: "د. مريم أحمد" }),
    ).toBeInTheDocument();
  });

  it("does not stay on the spinner when the selected sort chip is clicked again", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/metadata")) {
        return Promise.resolve(jsonResponse(METADATA_PAYLOAD));
      }
      return Promise.resolve(
        jsonResponse({ items: [DOCTOR], total: 1, page: 1, pageSize: 10 }),
      );
    });

    renderPage();

    await screen.findByRole("heading", { name: "د. مريم أحمد" });

    fireEvent.click(screen.getByRole("button", { name: "الأقرب موعدًا" }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "د. مريم أحمد" }),
      ).toBeInTheDocument();
    });
  });
});
