import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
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

    expect(
      await screen.findByRole("heading", { name: "د. مريم أحمد" }),
    ).toBeInTheDocument();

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

    expect(
      await screen.findByRole("heading", { name: "د. مريم أحمد" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("تعذر تحميل المواعيد المتاحة"),
    ).toBeInTheDocument();
  });

  it("submits cash or online booking, keeps confirm button last, and navigates to /booking/:code", async () => {
    const sevenDays = buildSevenCairoDays();
    const dayOne = sevenDays[1];
    const slotDayOne = `${dayOne.date}T08:00:00.000Z`;
    const fetchCalls: Array<{ url: string; body?: string }> = [];

    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      fetchCalls.push({
        url,
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      if (url.endsWith("/slots")) {
        return Promise.resolve(
          jsonResponse({
            days: [
              {
                date: dayOne.date,
                label: dayOne.label,
                slots: [{ startsAt: slotDayOne }],
              },
            ],
          }),
        );
      }
      if (url.endsWith("/appointments")) {
        return Promise.resolve(
          jsonResponse(
            {
              appointment: {
                id: "appt-1",
                code: "K7M9P2X4",
                doctor: {
                  id: "doc-1",
                  nameAr: "د. مريم أحمد",
                  clinicName: "عيادة الشفاء",
                  clinicAddress: "شارع مكرم عبيد",
                },
                patientName: "أحمد محمد",
                patientPhone: "01012345678",
                startsAt: slotDayOne,
                endsAt: `${dayOne.date}T08:30:00.000Z`,
                status: "confirmed",
                paymentMethod: "online",
                paymentStatus: "pending",
                checkedInAt: null,
                checkedInBy: null,
                canCancel: true,
                cancelledAt: null,
                cancelledBy: null,
              },
              canCancel: true,
            },
            201,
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
          <Route
            path="/booking/:code"
            element={<div data-testid="booking-confirmed-route">confirmed</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    const timeButton = await screen.findByRole("button", { name: /10:00/ });
    const confirmButton = screen.getByRole("button", { name: "تأكيد الحجز" });
    expect(confirmButton).toBeDisabled();

    fireEvent.click(timeButton);
    expect(confirmButton).toBeEnabled();

    const patientInput = screen.getByLabelText("اسم المريض بالكامل");
    const onlineRadio = screen.getByLabelText(/الدفع الإلكتروني بالبطاقة/);
    expect(
      Boolean(
        patientInput.compareDocumentPosition(onlineRadio) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        onlineRadio.compareDocumentPosition(confirmButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    fireEvent.change(patientInput, {
      target: { value: "أحمد محمد" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });
    fireEvent.click(onlineRadio);
    fireEvent.click(confirmButton);

    expect(
      await screen.findByTestId("booking-confirmed-route"),
    ).toBeInTheDocument();

    const postCall = fetchCalls.find((call) =>
      call.url.endsWith("/appointments"),
    );
    expect(JSON.parse(postCall?.body ?? "{}")).toEqual({
      doctorId: "doc-1",
      startsAt: slotDayOne,
      patientName: "أحمد محمد",
      patientPhone: "01012345678",
      paymentMethod: "online",
    });
  });

  it("handles SLOT_TAKEN by showing inline alert, refreshing slots, clearing selection, and disabling confirm", async () => {
    const sevenDays = buildSevenCairoDays();
    const dayOne = sevenDays[1];
    const takenSlot = `${dayOne.date}T08:00:00.000Z`;
    const freeSlot = `${dayOne.date}T08:30:00.000Z`;
    let slotRequestCount = 0;

    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/slots")) {
        slotRequestCount += 1;
        return Promise.resolve(
          jsonResponse({
            days: [
              {
                date: dayOne.date,
                label: dayOne.label,
                slots:
                  slotRequestCount === 1
                    ? [{ startsAt: takenSlot }, { startsAt: freeSlot }]
                    : [{ startsAt: freeSlot }],
              },
            ],
          }),
        );
      }
      if (url.endsWith("/appointments")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "SLOT_TAKEN",
                message: "تم حجز هذا الموعد للتو",
              },
            },
            409,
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
          nextAvailableSlot: takenSlot,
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

    const firstSlotButton = await screen.findByRole("button", {
      name: /10:00/,
    });
    fireEvent.click(firstSlotButton);

    fireEvent.change(screen.getByLabelText("اسم المريض بالكامل"), {
      target: { value: "أحمد محمد" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });

    const confirmButton = screen.getByRole("button", { name: "تأكيد الحجز" });
    fireEvent.click(confirmButton);

    expect(
      await screen.findByText(/عذراً، تم حجز هذا الموعد للتو/),
    ).toBeInTheDocument();
    expect(slotRequestCount).toBe(2);
    expect(screen.getByRole("button", { name: "تأكيد الحجز" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /10:00/ })).toBeNull();

    const refreshedSlotButton = await screen.findByRole("button", {
      name: /10:30/,
    });
    fireEvent.click(refreshedSlotButton);

    expect(screen.queryByText(/عذراً، تم حجز هذا الموعد للتو/)).toBeNull();
    expect(screen.getByRole("button", { name: "تأكيد الحجز" })).toBeEnabled();
  });

  it("shows inline validation errors for empty and invalid patient details", async () => {
    const sevenDays = buildSevenCairoDays();
    const dayOne = sevenDays[1];
    const slotDayOne = `${dayOne.date}T08:00:00.000Z`;
    let appointmentRequestCount = 0;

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
            ],
          }),
        );
      }
      if (url.endsWith("/appointments")) {
        appointmentRequestCount += 1;
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "VALIDATION_ERROR",
                message: "بيانات غير مكتملة",
              },
            },
            400,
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
          nextAvailableSlot: slotDayOne,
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

    const timeButton = await screen.findByRole("button", { name: /10:00/ });
    fireEvent.click(timeButton);

    const confirmButton = screen.getByRole("button", { name: "تأكيد الحجز" });
    fireEvent.click(confirmButton);

    expect(
      await screen.findByText("الاسم يجب أن يكون بين 3 و60 حرفاً"),
    ).toBeInTheDocument();
    expect(screen.getByText(/رقم الهاتف غير صحيح/)).toBeInTheDocument();
    expect(appointmentRequestCount).toBe(0);

    fireEvent.change(screen.getByLabelText("اسم المريض بالكامل"), {
      target: { value: "أحمد محمد" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "12345" },
    });
    fireEvent.click(confirmButton);

    expect(await screen.findByText(/رقم الهاتف غير صحيح/)).toBeInTheDocument();
    expect(screen.queryByText("الاسم يجب أن يكون بين 3 و60 حرفاً")).toBeNull();
    expect(appointmentRequestCount).toBe(0);
  });

  it("shows the generic booking error for a non-slot-taken conflict", async () => {
    const sevenDays = buildSevenCairoDays();
    const dayOne = sevenDays[1];
    const slotDayOne = `${dayOne.date}T08:00:00.000Z`;
    let slotRequestCount = 0;

    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/slots")) {
        slotRequestCount += 1;
        return Promise.resolve(
          jsonResponse({
            days: [
              {
                date: dayOne.date,
                label: dayOne.label,
                slots: [{ startsAt: slotDayOne }],
              },
            ],
          }),
        );
      }
      if (url.endsWith("/appointments")) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "OTHER_CONFLICT",
                message: "تعذر إتمام الحجز بسبب تعارض آخر",
              },
            },
            409,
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
          nextAvailableSlot: slotDayOne,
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

    const timeButton = await screen.findByRole("button", { name: /10:00/ });
    fireEvent.click(timeButton);

    fireEvent.change(screen.getByLabelText("اسم المريض بالكامل"), {
      target: { value: "أحمد محمد" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });

    const confirmButton = screen.getByRole("button", { name: "تأكيد الحجز" });
    fireEvent.click(confirmButton);

    expect(await screen.findByText("تعذر إتمام الحجز")).toBeInTheDocument();
    expect(screen.queryByText(/عذراً، تم حجز هذا الموعد للتو/)).toBeNull();
    expect(slotRequestCount).toBe(1);
    expect(screen.getByRole("button", { name: "تأكيد الحجز" })).toBeEnabled();
  });

  it("prefills patient name after cold auth hydration on /doctors/:id", async () => {
    let resolveMe!: (response: Response) => void;

    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return new Promise<Response>((resolve) => {
          resolveMe = resolve;
        });
      }
      if (url.endsWith("/slots")) {
        return Promise.resolve(jsonResponse({ days: [] }));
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
        <AuthProvider>
          <Routes>
            <Route path="/doctors/:id" element={<DoctorDetailPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    const nameInput = await screen.findByLabelText("اسم المريض بالكامل");
    expect(nameInput).toHaveValue("");

    resolveMe(
      jsonResponse({
        user: {
          id: "pat-1",
          name: "يوسف سامي",
          email: "youssef@example.com",
          role: "patient",
        },
      }),
    );

    expect(await screen.findByDisplayValue("يوسف سامي")).toBeInTheDocument();
  });
});
