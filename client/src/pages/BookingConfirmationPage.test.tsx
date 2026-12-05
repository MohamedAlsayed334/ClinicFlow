import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Appointment } from "../api/types";
import BookingConfirmationPage from "./BookingConfirmationPage";

const SAMPLE_APPOINTMENT: Appointment = {
  code: "AB12CD34",
  status: "confirmed",
  startsAt: "2026-12-06T08:00:00.000Z",
  endsAt: "2026-12-06T08:30:00.000Z",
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

describe("BookingConfirmationPage", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("renders booking details, code, copy button, and cancel button when canCancel is true", () => {
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/booking/AB12CD34",
            state: { appointment: SAMPLE_APPOINTMENT },
          },
        ]}
      >
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "حجزك اتأكد بنجاح" }),
    ).toBeInTheDocument();
    expect(screen.getByText("AB12CD34")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "نسخ الكود" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/أحمد محمد/)).toBeInTheDocument();
    expect(screen.getByText(/د. مريم أحمد/)).toBeInTheDocument();
    expect(screen.getByText(/عيادة الشفاء/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "إلغاء الحجز" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "العودة للرئيسية" }),
    ).toBeInTheDocument();
  });

  it("reads appointment from sessionStorage and hides cancel button when canCancel is false", () => {
    sessionStorage.setItem(
      "clinicflow_booking_XY98ZW76",
      JSON.stringify({
        ...SAMPLE_APPOINTMENT,
        code: "XY98ZW76",
        canCancel: false,
      }),
    );

    render(
      <MemoryRouter initialEntries={["/booking/XY98ZW76"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("XY98ZW76")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "إلغاء الحجز" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("لا يمكن إلغاء الحجز قبل الموعد بأقل من 3 ساعات."),
    ).toBeInTheDocument();
  });

  it("shows fallback with lookup link when neither router state nor sessionStorage exists", () => {
    render(
      <MemoryRouter initialEntries={["/booking/MISSING1"]}>
        <Routes>
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "تفاصيل الحجز غير متوفرة حالياً" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "الاستعلام عن الحجز" }),
    ).toHaveAttribute("href", "/lookup?code=MISSING1");
  });
});
