import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { PatientRecord } from "../api/types";
import MyRecordsPage from "./MyRecordsPage";

const OLDER_RECORD: PatientRecord = {
  appointment: {
    id: "appt-older",
    code: "OLD12345",
    startsAt: "2026-10-01T09:00:00.000Z",
    endsAt: "2026-10-01T09:30:00.000Z",
    doctor: {
      id: "doc-1",
      nameAr: "د. كريم حسن",
      titleAr: "أخصائي باطنة",
      clinicName: "مركز المعادي الطبي",
    },
  },
  visit: {
    id: "visit-older",
    appointmentId: "appt-older",
    symptomsAr: "صداع مستمر",
    diagnosisAr: "صداع توتري",
    notesAr: "الإكثار من شرب الماء والنوم المنتظم",
    createdAt: "2026-10-01T09:40:00.000Z",
    updatedAt: "2026-10-01T09:40:00.000Z",
  },
  prescriptions: [
    {
      id: "presc-1",
      visitId: "visit-older",
      medicationAr: "باراسيتامول",
      doseAr: "قرص 500 مجم",
      frequencyAr: "كل 8 ساعات",
      durationDays: 5,
      notesAr: "بعد الأكل",
      createdAt: "2026-10-01T09:41:00.000Z",
      updatedAt: "2026-10-01T09:41:00.000Z",
    },
  ],
};

const NEWER_RECORD: PatientRecord = {
  appointment: {
    id: "appt-newer",
    code: "NEW12345",
    startsAt: "2026-11-15T11:00:00.000Z",
    endsAt: "2026-11-15T11:30:00.000Z",
    doctor: {
      id: "doc-2",
      nameAr: "د. مريم أحمد",
      titleAr: "أخصائية أطفال",
      clinicName: "عيادة الشفاء",
    },
  },
  visit: {
    id: "visit-newer",
    appointmentId: "appt-newer",
    symptomsAr: "حرارة وسعال",
    diagnosisAr: "التهاب شعبي",
    notesAr: "متابعة بعد أسبوع",
    createdAt: "2026-11-15T11:40:00.000Z",
    updatedAt: "2026-11-15T11:40:00.000Z",
  },
  prescriptions: [],
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/my-records"]}>
      <MyRecordsPage />
    </MemoryRouter>,
  );
}

describe("MyRecordsPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("lists visits newest first with diagnosis, notes and prescriptions", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      requestedUrls.push(String(input));
      return Promise.resolve(
        jsonResponse({ records: [OLDER_RECORD, NEWER_RECORD] }),
      );
    }) as typeof fetch;

    renderPage();

    expect(await screen.findByText("التهاب شعبي")).toBeInTheDocument();

    const doctorHeadings = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(doctorHeadings).toEqual(["د. مريم أحمد", "د. كريم حسن"]);

    expect(screen.getByText("صداع توتري")).toBeInTheDocument();
    expect(
      screen.getByText("الإكثار من شرب الماء والنوم المنتظم"),
    ).toBeInTheDocument();
    expect(screen.getByText("باراسيتامول")).toBeInTheDocument();
    expect(screen.getByText(/قرص 500 مجم/)).toBeInTheDocument();
    expect(screen.getByText(/كل 8 ساعات/)).toBeInTheDocument();
    expect(screen.getByText(/5 يوم/)).toBeInTheDocument();
    expect(
      screen.getByText("لا توجد أدوية موصوفة في هذه الزيارة."),
    ).toBeInTheDocument();

    expect(requestedUrls).toHaveLength(1);
    expect(requestedUrls[0]).toMatch(/\/me\/records$/);
    expect(requestedUrls[0]).not.toMatch(/patientId|patient=/);
  });

  it("renders an Arabic empty state when there are no past visits", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ records: [] })) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "لا توجد زيارات سابقة" }),
    ).toBeInTheDocument();
  });

  it("shows an error state and retries the request", async () => {
    let attempt = 0;
    globalThis.fetch = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "SERVER_ERROR", message: "خطأ مؤقت" } },
            500,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ records: [NEWER_RECORD] }));
    }) as typeof fetch;

    renderPage();

    expect(
      await screen.findByText("تعذر تحميل سجلك الطبي"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));

    expect(await screen.findByText("التهاب شعبي")).toBeInTheDocument();
  });
});
