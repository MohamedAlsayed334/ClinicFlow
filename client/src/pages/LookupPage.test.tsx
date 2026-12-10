import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { AppointmentDto } from "../api/types";
import LookupPage from "./LookupPage";

const FOUND_APPOINTMENT: AppointmentDto = {
  id: "appt-1",
  code: "K7M9P2X4",
  doctor: {
    id: "doc-1",
    nameAr: "د. كريم حسن",
    clinicName: "عيادة طبّي",
    clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  },
  patientName: "منى علي",
  patientPhone: "01012345678",
  startsAt: "2026-12-03T10:00:00.000Z",
  endsAt: "2026-12-03T10:30:00.000Z",
  status: "confirmed",
  paymentMethod: "online",
  paymentStatus: "paid",
  checkedInAt: null,
  checkedInBy: null,
  canCancel: true,
  cancelledAt: null,
  cancelledBy: null,
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderLookup(initialEntry = "/lookup") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/lookup" element={<LookupPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LookupPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renders initial empty state, validates fields, and shows loading then error state with retry", async () => {
    let resolvePending!: (response: Response) => void;
    let attempt = 0;

    globalThis.fetch = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Promise<Response>((resolve) => {
          resolvePending = resolve;
        });
      }
      return Promise.resolve(jsonResponse({ appointment: FOUND_APPOINTMENT }));
    }) as typeof fetch;

    renderLookup();

    expect(screen.getByText("ابحث برقم الحجز ورقم الهاتف")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "بحث عن الحجز" }));
    expect(screen.getByText("يرجى إدخال رقم الحجز")).toBeInTheDocument();
    expect(
      screen.getByText(
        "رقم الهاتف غير صحيح (يجب أن يبدأ بـ 01 ومكون من 11 رقماً)",
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("رقم الحجز"), {
      target: { value: "k7m9p2x4" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "بحث عن الحجز" }));

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("جاري البحث عن الحجز...")).toBeInTheDocument();

    resolvePending(
      jsonResponse(
        { error: { code: "SERVER_ERROR", message: "خطأ مؤقت بالخادم" } },
        500,
      ),
    );

    expect(
      await screen.findByText("تعذر الاستعلام عن الحجز"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(await screen.findByText("د. كريم حسن")).toBeInTheDocument();
  });

  it("shows identical not-found messaging for wrong code and wrong phone", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: "NOT_FOUND",
            message: "لم يتم العثور على حجز بهذه البيانات",
          },
        },
        404,
      ),
    ) as typeof fetch;

    renderLookup();

    fireEvent.change(screen.getByLabelText("رقم الحجز"), {
      target: { value: "WRONGCODE" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "بحث عن الحجز" }));

    const wrongCodeHeading = await screen.findByRole("heading", {
      name: "لم يتم العثور على حجز بهذه البيانات",
    });
    const wrongCodeBody = screen.getByText(/تأكد من صحة رقم الحجز/);
    const firstNotFoundSnapshot = `${wrongCodeHeading.textContent}|${wrongCodeBody.textContent}`;

    fireEvent.change(screen.getByLabelText("رقم الحجز"), {
      target: { value: "K7M9P2X4" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01099999999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "بحث عن الحجز" }));

    const wrongPhoneHeading = await screen.findByRole("heading", {
      name: "لم يتم العثور على حجز بهذه البيانات",
    });
    const wrongPhoneBody = screen.getByText(/تأكد من صحة رقم الحجز/);
    const secondNotFoundSnapshot = `${wrongPhoneHeading.textContent}|${wrongPhoneBody.textContent}`;

    expect(secondNotFoundSnapshot).toBe(firstNotFoundSnapshot);
  });

  it("displays found booking and cancels it through the confirmation dialog", async () => {
    const cancelBodies: string[] = [];
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/appointments/cancel")) {
        if (typeof init?.body === "string") {
          cancelBodies.push(init.body);
        }
        return Promise.resolve(
          jsonResponse({
            appointment: {
              ...FOUND_APPOINTMENT,
              status: "cancelled",
              canCancel: false,
              cancelledAt: "2026-12-01T10:00:00.000Z",
              cancelledBy: "guest",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ appointment: FOUND_APPOINTMENT }));
    }) as typeof fetch;

    renderLookup();

    fireEvent.change(screen.getByLabelText("رقم الحجز"), {
      target: { value: "k7m9p2x4" },
    });
    fireEvent.change(screen.getByLabelText("رقم الهاتف المحمول"), {
      target: { value: "01012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "بحث عن الحجز" }));

    expect(await screen.findByText("د. كريم حسن")).toBeInTheDocument();
    expect(screen.getByText("K7M9P2X4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إلغاء الحجز" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "نعم، إلغاء الحجز" }));

    await waitFor(() => {
      expect(screen.getByText("تم إلغاء هذا الحجز")).toBeInTheDocument();
    });

    expect(cancelBodies).toHaveLength(1);
    expect(JSON.parse(cancelBodies[0])).toEqual({
      code: "K7M9P2X4",
      phone: "01012345678",
    });
  });
});
