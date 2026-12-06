import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Chip } from "./Chip";
import { FormField } from "./FormField";
import { DoctorImage, DEFAULT_DOCTOR_IMAGE } from "./DoctorImage";
import { DoctorCard } from "./DoctorCard";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { AuthContext, type AuthContextValue } from "../context/useAuth";
import { ThemeProvider } from "../context/ThemeContext";
import type { AuthUser } from "../api/types";
import { Pagination } from "./Pagination";
import type { DoctorListItem } from "../api/types";

const sampleDoctor: DoctorListItem = {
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
  nextAvailableSlot: "2026-11-29T08:00:00.000Z",
  imageUrl: null,
};

describe("Chip", () => {
  it("reflects active state and invokes onClick", () => {
    const onClick = vi.fn();
    render(
      <Chip active={true} onClick={onClick}>
        الأعلى تقييماً
      </Chip>,
    );

    const button = screen.getByRole("button", { name: /الأعلى تقييماً/ });
    expect(button).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("FormField", () => {
  it("displays inline Arabic error message and sets aria-invalid", () => {
    render(
      <FormField
        id="patientPhone"
        label="رقم الموبايل"
        error="رقم الموبايل غير صحيح"
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        )}
      </FormField>,
    );

    const input = screen.getByLabelText("رقم الموبايل");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("رقم الموبايل غير صحيح")).toBeInTheDocument();
  });
});

describe("DoctorImage", () => {
  it("uses local fallback SVG when imageUrl is absent", () => {
    render(<DoctorImage nameAr="د. مريم أحمد" imageUrl={null} />);
    const img = screen.getByRole("img", { name: "د. مريم أحمد" });
    expect(img).toHaveAttribute("src", DEFAULT_DOCTOR_IMAGE);
  });

  it("renders proxy imageUrl when provided and falls back on error", () => {
    render(
      <DoctorImage nameAr="د. مريم أحمد" imageUrl="/api/doctors/doc-1/image" />,
    );
    const img = screen.getByRole("img", { name: "د. مريم أحمد" });
    expect(img.getAttribute("src")).toContain("/api/doctors/doc-1/image");

    fireEvent.error(img);
    expect(img).toHaveAttribute("src", DEFAULT_DOCTOR_IMAGE);
  });
});

describe("DoctorCard", () => {
  it("renders doctor details, EGP fee, default image, and booking link", () => {
    render(
      <MemoryRouter>
        <DoctorCard doctor={sampleDoctor} />
      </MemoryRouter>,
    );

    expect(screen.getByText("د. مريم أحمد")).toBeInTheDocument();
    expect(screen.getByText("استشاري طب الأطفال")).toBeInTheDocument();
    expect(screen.getByText("أطفال")).toBeInTheDocument();
    expect(screen.getByText(/مدينة نصر/)).toBeInTheDocument();
    expect(screen.getByText(/350/)).toBeInTheDocument();
    expect(screen.getByText(/EGP/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /عرض المواعيد والحجز/ }),
    ).toHaveAttribute("href", "/doctors/doc-1");
  });
});

describe("Header", () => {
  it("toggles mobile navigation menu with accessible aria-expanded", () => {
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );

    const toggle = screen.getByRole("button", { name: /فتح القائمة/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  function makeAuthValue(user: AuthUser): AuthContextValue {
    return {
      user,
      loading: false,
      login: async () => user,
      register: async () => user,
      logout: async () => undefined,
      setUser: vi.fn(),
    };
  }

  it("shows patient links including records and hides guest lookup for patients", () => {
    const authValue = makeAuthValue({
      id: "u1",
      name: "سارة",
      email: "s@example.com",
      role: "patient",
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <Header />
          <Footer />
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(
      screen.getAllByRole("link", { name: "مواعيدي" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: "سجلي الطبي" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("link", { name: "استعلام عن حجز" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "تسجيل الدخول" }),
    ).not.toBeInTheDocument();
  });

  it("isolates doctor navigation from public and admin links", () => {
    const authValue = makeAuthValue({
      id: "u2",
      name: "د. أحمد",
      email: "d@example.com",
      role: "doctor",
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <Header />
          <Footer />
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(
      screen.getAllByRole("link", { name: "جدول الطبيب" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("link", { name: "الأطباء" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "استعلام عن حجز" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "إدارة الأطباء" }),
    ).not.toBeInTheDocument();
  });

  it("toggles light and dark theme attribute on documentElement", () => {
    localStorage.removeItem("clinicflow-theme");
    render(
      <ThemeProvider>
        <MemoryRouter>
          <Header />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(document.documentElement).toHaveAttribute("data-bs-theme", "light");
    const toggleButtons = screen.getAllByRole("button", {
      name: /التبديل إلى الوضع الداكن/,
    });
    fireEvent.click(toggleButtons[0]);
    expect(document.documentElement).toHaveAttribute("data-bs-theme", "dark");
    expect(localStorage.getItem("clinicflow-theme")).toBe("dark");
  });
});

describe("Pagination", () => {
  it("triggers page changes with Western digits", () => {
    const onPageChange = vi.fn();
    render(
      <Pagination
        page={2}
        total={25}
        pageSize={10}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText("صفحة 2 من 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
