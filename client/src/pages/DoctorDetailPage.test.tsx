import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DoctorDetailPage from "./DoctorDetailPage";
import { buildSevenCairoDays } from "../utils/dateTime";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("DoctorDetailPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renders seven Cairo day chips and allows switching days and selecting time chips", async () => {
    const sevenDays = buildSevenCairoDays();
    const dayOne = sevenDays[1];
    const dayTwo = sevenDays[2];

    const slotDayOne = `${dayOne.date}T08:00:00.000Z`;
    const slotDayTwo = `${dayTwo.date}T12:30:00.000Z`;

    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/slots")) {
        return Promise.resolve(
          jsonResponse({
            days: [
              {
                date: dayOne.date,
                label: dayOne.label,
                slots: [{ startsAt: slotDayOne }],
              },
              {
                date: dayTwo.date,
                label: dayTwo.label,
                slots: [{ startsAt: slotDayTwo }],
              },
            ],
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({
          id: "doc-1",
          nameAr: "د. مريم أحمد",
          titleAr: "استشاري طب الأطفال",
          specialty: { id: "spec-1", nameAr: "أطفال" },
          area: { id: "area-1", nameAr: "مدينة نصر" },
          yearsOfExperience: 10,
          rating: 4.8,
          reviewCount: 124,
          consultationFee: 350,
          clinicName: "عيادة الشفاء",
          clinicAddress: "شارع مكرم عبيد",
          workingHoursLabel: "10:00 - 18:00",
          nextAvailableSlot: slotDayOne,
          imageUrl: null,
          weeklySchedule: [
            { dayOfWeek: 0, startTime: "10:00", endTime: "18:00" },
          ],
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/doctors/doc-1"]}>
        <Routes>
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("د. مريم أحمد")).toBeInTheDocument();

    const dayButtons = screen.getAllByTestId("cairo-day-chip");
    expect(dayButtons).toHaveLength(7);

    const timeButtonOne = screen.getByRole("button", { name: /10:00/ });
    expect(timeButtonOne).toBeInTheDocument();

    fireEvent.click(dayButtons[2]);
    const timeButtonTwo = await screen.findByRole("button", { name: /02:30/ });
    fireEvent.click(timeButtonTwo);

    expect(timeButtonTwo).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/تم تحديد الموعد بنجاح/)).toBeInTheDocument();
  });

  it("renders empty-slots state when doctor has no slots in the 7-day horizon", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/slots")) {
        return Promise.resolve(jsonResponse({ days: [] }));
      }
      return Promise.resolve(
        jsonResponse({
          id: "doc-2",
          nameAr: "د. سلمى عادل",
          titleAr: "طبيبة أطفال",
          specialty: { id: "spec-1", nameAr: "أطفال" },
          area: { id: "area-1", nameAr: "مدينة نصر" },
          yearsOfExperience: 5,
          rating: 4.7,
          reviewCount: 62,
          consultationFee: 250,
          clinicName: "عيادة الرحمة",
          clinicAddress: "شارع مصطفى النحاس",
          workingHoursLabel: "",
          nextAvailableSlot: null,
          imageUrl: null,
          weeklySchedule: [],
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/doctors/doc-2"]}>
        <Routes>
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        "لا توجد مواعيد متاحة خلال الأيام السبعة القادمة",
      ),
    ).toBeInTheDocument();
  });

  it("renders not-found state when doctor API returns 404", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { error: { code: "NOT_FOUND", message: "الطبيب غير موجود" } },
          404,
        ),
      ) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/doctors/unknown"]}>
        <Routes>
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "الطبيب غير موجود" }),
    ).toBeInTheDocument();
  });

  it("keeps doctor profile visible when slots endpoint fails", async () => {
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/slots")) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "SERVER_ERROR", message: "تعذر جلب المواعيد" } },
            500,
          ),
        );
      }
      return Promise.resolve(
        jsonResponse({
          id: "doc-1",
          nameAr: "د. مريم أحمد",
          titleAr: "استشاري طب الأطفال",
          specialty: { id: "spec-1", nameAr: "أطفال" },
          area: { id: "area-1", nameAr: "مدينة نصر" },
          yearsOfExperience: 10,
          rating: 4.8,
          reviewCount: 124,
          consultationFee: 350,
          clinicName: "عيادة الشفاء",
          clinicAddress: "شارع مكرم عبيد",
          workingHoursLabel: "10:00 - 18:00",
          nextAvailableSlot: null,
          imageUrl: null,
          weeklySchedule: [],
        }),
      );
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={["/doctors/doc-1"]}>
        <Routes>
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("د. مريم أحمد")).toBeInTheDocument();
    expect(
      await screen.findByText("تعذر تحميل المواعيد المتاحة"),
    ).toBeInTheDocument();
  });
});
