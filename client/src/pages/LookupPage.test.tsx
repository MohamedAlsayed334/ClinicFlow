import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LookupPage from "./LookupPage";

const APPOINTMENT = {
  code: "ABCD2345",
  status: "confirmed",
  startsAt: "2030-12-06T08:00:00.000Z",
  endsAt: "2030-12-06T08:30:00.000Z",
  patientName: "أحمد محمد",
  patientPhone: "01012345678",
  doctor: {
    id: "doc-1",
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    consultationFee: 300,
  },
  canCancel: true,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/lookup"]}>
      <LookupPage />
    </MemoryRouter>,
  );
}

function fillForm(code: string, phone: string) {
  fireEvent.change(screen.getByLabelText(/كود الحجز/), {
    target: { value: code },
  });
  fireEvent.change(screen.getByLabelText(/رقم الموبايل/), {
    target: { value: phone },
  });
  fireEvent.click(screen.getByRole("button", { name: "بحث عن الحجز" }));
}

describe("LookupPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows inline errors and sends no request for an invalid phone", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    renderPage();
    fillForm("ABCD2345", "123");

    expect(
      await screen.findByText(
        "رقم الموبايل غير صحيح، يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً",
      ),
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("shows the not-found message for a wrong phone", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: { code: "NOT_FOUND", message: "غير موجود" },
          }),
          { status: 404, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    renderPage();
    fillForm("ABCD2345", "01099999999");

    expect(
      await screen.findByText(
        "لم يتم العثور على حجز مطابق لهذا الكود ورقم الموبايل.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the network message with retry and recovers on retry", async () => {
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ appointment: APPOINTMENT }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    renderPage();
    fillForm("ABCD2345", "01012345678");

    expect(
      await screen.findByText(
        "تعذر الاتصال بالخادم، يرجى التحقق من الاتصال والمحاولة مرة أخرى",
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));

    expect(await screen.findByText("ABCD2345")).toBeInTheDocument();
    expect(screen.getByText(/د\. مريم أحمد/)).toBeInTheDocument();
  });

  it("maps server fields.code and fields.phone onto the lookup inputs", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_ERROR",
            message: "بيانات غير صحيحة",
            fields: {
              code: "كود الحجز غير صالح",
              phone: "رقم الهاتف غير صالح",
            },
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );

    renderPage();
    fillForm("ABCD2345", "01012345678");

    expect(await screen.findByText("كود الحجز غير صالح")).toBeInTheDocument();
    expect(screen.getByText("رقم الهاتف غير صالح")).toBeInTheDocument();
  });
});
