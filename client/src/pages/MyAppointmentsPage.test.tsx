import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ApiError, cancelMyAppointment, fetchMyAppointments } from "../api";
import type { Appointment } from "../api/types";
import { ar } from "../content/ar";
import MyAppointmentsPage from "./MyAppointmentsPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    fetchMyAppointments: vi.fn(),
    cancelMyAppointment: vi.fn(),
  };
});

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    code: "AB12CD34",
    status: "confirmed",
    startsAt: "2026-12-10T10:00:00.000Z",
    endsAt: "2026-12-10T10:30:00.000Z",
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
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <MyAppointmentsPage />
    </MemoryRouter>,
  );
}

describe("MyAppointmentsPage", () => {
  beforeEach(() => {
    vi.mocked(fetchMyAppointments).mockReset();
    vi.mocked(cancelMyAppointment).mockReset();
  });

  it("renders upcoming and past appointments and disables cancel when canCancel is false", async () => {
    vi.mocked(fetchMyAppointments).mockResolvedValue({
      upcoming: [
        makeAppointment({
          code: "UP12CD34",
          canCancel: false,
        }),
      ],
      past: [
        makeAppointment({
          code: "PA12CD34",
          startsAt: "2026-11-01T10:00:00.000Z",
          endsAt: "2026-11-01T10:30:00.000Z",
          doctor: {
            id: "doc-2",
            nameAr: "د. خالد حسن",
            titleAr: "أخصائي باطنة",
            clinicName: "عيادة النيل",
            clinicAddress: "شارع الجيزة",
            consultationFee: 250,
          },
        }),
      ],
    });

    renderPage();

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: ar.myAppointments.upcomingTitle }),
      ).toBeInTheDocument();
    });

    const cancelButton = screen.getByRole("button", {
      name: ar.myAppointments.cancelButton,
    });
    expect(cancelButton).toBeDisabled();
    expect(
      screen.getByText(ar.myAppointments.cannotCancelHint),
    ).toBeInTheDocument();
    expect(screen.getByText("د. خالد حسن")).toBeInTheDocument();
  });

  it("cancels an appointment after confirmation and updates the card", async () => {
    const appointment = makeAppointment({ code: "UP12CD34" });
    vi.mocked(fetchMyAppointments).mockResolvedValue({
      upcoming: [appointment],
      past: [],
    });
    vi.mocked(cancelMyAppointment).mockResolvedValue({
      appointment: {
        ...appointment,
        status: "cancelled",
        canCancel: false,
      },
    });

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", {
        name: ar.myAppointments.cancelButton,
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: ar.myAppointments.cancelConfirmTitle,
    });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.myAppointments.cancelConfirmYes,
      }),
    );

    expect(
      await screen.findByText(ar.myAppointments.cancelSuccess),
    ).toBeInTheDocument();
    expect(cancelMyAppointment).toHaveBeenCalledWith("UP12CD34");
    expect(
      screen.getByText(ar.myAppointments.statusCancelled),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: ar.myAppointments.cancelButton,
      }),
    ).not.toBeInTheDocument();
  });

  it("reloads the list when cancel fails with CANCEL_WINDOW_PASSED or ALREADY_CANCELLED", async () => {
    const appointment = makeAppointment({ code: "UP12CD34", canCancel: true });
    vi.mocked(fetchMyAppointments)
      .mockResolvedValueOnce({
        upcoming: [appointment],
        past: [],
      })
      .mockResolvedValueOnce({
        upcoming: [{ ...appointment, canCancel: false }],
        past: [],
      })
      .mockResolvedValueOnce({
        upcoming: [{ ...appointment, status: "cancelled", canCancel: false }],
        past: [],
      });

    vi.mocked(cancelMyAppointment)
      .mockRejectedValueOnce(
        new ApiError(
          422,
          "CANCEL_WINDOW_PASSED",
          "لا يمكن إلغاء الموعد قبل أقل من 3 ساعات من موعده",
        ),
      )
      .mockRejectedValueOnce(
        new ApiError(409, "ALREADY_CANCELLED", "ملغي مسبقاً"),
      );

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", {
        name: ar.myAppointments.cancelButton,
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: ar.myAppointments.cancelConfirmTitle,
    });
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.myAppointments.cancelConfirmYes,
      }),
    );

    expect(
      await screen.findByText(ar.myAppointments.cancelWindowPassed),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMyAppointments).toHaveBeenCalledTimes(2);
      expect(
        screen.getByText(ar.myAppointments.cannotCancelHint),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.myAppointments.cancelConfirmYes,
      }),
    );

    expect(
      await screen.findByText(ar.myAppointments.alreadyCancelled),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMyAppointments).toHaveBeenCalledTimes(3);
      expect(
        screen.getByText(ar.myAppointments.statusCancelled),
      ).toBeInTheDocument();
    });
  });
});
