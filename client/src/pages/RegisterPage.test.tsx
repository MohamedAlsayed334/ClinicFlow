import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { ApiError, getCurrentUser, registerUser } from "../api";
import type { User } from "../api/types";
import { AuthProvider } from "../context/AuthProvider";
import { ar } from "../content/ar";
import RegisterPage from "./RegisterPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(),
    registerUser: vi.fn(),
  };
});

const PATIENT: User = {
  id: "user-1",
  name: "سارة أحمد",
  email: "sara@example.com",
  role: "patient",
};

function LocationDisplay() {
  const location = useLocation();
  return (
    <div data-testid="location-display">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function getNameField() {
  return screen.getByLabelText(/^الاسم بالكامل/);
}

function getEmailField() {
  return screen.getByLabelText(/^البريد الإلكتروني/);
}

function getPasswordField() {
  return screen.getByLabelText(/^كلمة المرور/);
}

function getConfirmField() {
  return screen.getByLabelText(/^تأكيد كلمة المرور/);
}

function fillRegistration(confirmPassword = "password123") {
  fireEvent.change(getNameField(), { target: { value: "سارة أحمد" } });
  fireEvent.change(getEmailField(), {
    target: { value: "sara@example.com" },
  });
  fireEvent.change(getPasswordField(), {
    target: { value: "password123" },
  });
  fireEvent.change(getConfirmField(), {
    target: { value: confirmPassword },
  });
}

describe("RegisterPage", () => {
  beforeEach(() => {
    vi.mocked(getCurrentUser).mockRejectedValue(
      new ApiError(401, "UNAUTHENTICATED", "يرجى تسجيل الدخول أولاً"),
    );
    vi.mocked(registerUser).mockReset();
  });

  it("enforces the 8-character password rule on registration", async () => {
    renderRegister();
    await screen.findByLabelText(/^الاسم بالكامل/);

    fireEvent.change(getNameField(), { target: { value: "سارة أحمد" } });
    fireEvent.change(getEmailField(), {
      target: { value: "sara@example.com" },
    });
    fireEvent.change(getPasswordField(), { target: { value: "1234567" } });
    fireEvent.change(getConfirmField(), { target: { value: "1234567" } });
    fireEvent.click(
      screen.getByRole("button", { name: ar.auth.registerButton }),
    );

    expect(
      await screen.findByText(ar.validation.invalidPassword),
    ).toBeInTheDocument();
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("requires matching passwords before calling the API", () => {
    renderRegister();

    fillRegistration("different123");
    fireEvent.click(
      screen.getByRole("button", { name: ar.auth.registerButton }),
    );

    expect(
      screen.getByText(ar.auth.confirmPasswordMismatch),
    ).toBeInTheDocument();
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("maps EMAIL_TAKEN to an inline email error", async () => {
    vi.mocked(registerUser).mockRejectedValue(
      new ApiError(409, "EMAIL_TAKEN", "البريد الإلكتروني مسجل بالفعل"),
    );
    renderRegister();

    fillRegistration();
    fireEvent.click(
      screen.getByRole("button", { name: ar.auth.registerButton }),
    );

    expect(await screen.findByText(ar.auth.emailTaken)).toBeInTheDocument();
    expect(registerUser).toHaveBeenCalledWith({
      name: "سارة أحمد",
      email: "sara@example.com",
      password: "password123",
    });
  });

  it("sends a new patient to their appointments after registration", async () => {
    vi.mocked(registerUser).mockResolvedValue({ user: PATIENT });
    renderRegister();

    fillRegistration();
    fireEvent.click(
      screen.getByRole("button", { name: ar.auth.registerButton }),
    );

    expect(await screen.findByText("/my-appointments")).toBeInTheDocument();
  });
});
