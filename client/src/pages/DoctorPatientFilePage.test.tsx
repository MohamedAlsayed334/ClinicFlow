import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type {
  AddPrescriptionPayload,
  AuthUser,
  DoctorVisitDto,
  PatientHistoryResponse,
  PrescriptionRecord,
  QueueAppointmentDto,
  RecordVisitPayload,
} from "../api/types";
import { ar } from "../content/ar";
import { AuthContext, type AuthContextValue } from "../context/useAuth";
import DoctorPatientFilePage from "./DoctorPatientFilePage";

const PATIENT = {
  id: "patient-1",
  name: "منى علي",
  phone: "01012345678",
};

const DOCTOR_USER: AuthUser = {
  id: "doctor-user-1",
  name: "د. كريم حسن",
  email: "karim@example.com",
  role: "doctor",
};

const OTHER_DOCTOR_ID = "doctor-user-2";

const DOCTOR_SUMMARY = {
  id: "doctor-1",
  nameAr: "د. كريم حسن",
  clinicName: "عيادة طبّي",
  clinicAddress: "١٢ شارع مكرم عبيد، مدينة نصر",
  consultationFee: 300,
};

function makeAppointment(
  overrides: Partial<QueueAppointmentDto> = {},
): QueueAppointmentDto {
  return {
    id: "appt-default",
    code: "DEFAULT1",
    patientName: PATIENT.name,
    patientPhone: PATIENT.phone,
    startsAt: "2026-12-07T09:00:00.000Z",
    endsAt: "2026-12-07T09:30:00.000Z",
    status: "confirmed",
    paymentMethod: "cash",
    paymentStatus: "pending",
    checkedInAt: null,
    checkedInBy: null,
    doctor: DOCTOR_SUMMARY,
    ...overrides,
  };
}

function makeVisit(overrides: Partial<DoctorVisitDto> = {}): DoctorVisitDto {
  return {
    id: "visit-default",
    appointmentId: "appt-default",
    patientId: PATIENT.id,
    doctorId: DOCTOR_SUMMARY.id,
    authorId: DOCTOR_USER.id,
    symptomsAr: "أعراض المرض",
    diagnosisAr: "التشخيص الطبي",
    notesAr: "ملاحظات الزيارة",
    createdAt: "2026-12-07T09:40:00.000Z",
    updatedAt: "2026-12-07T09:40:00.000Z",
    ...overrides,
  };
}

function makePrescription(
  overrides: Partial<PrescriptionRecord> = {},
): PrescriptionRecord {
  return {
    id: "presc-default",
    visitId: "visit-default",
    medicationAr: "باراسيتامول",
    doseAr: "قرص واحد",
    frequencyAr: "كل 8 ساعات",
    durationDays: 5,
    notesAr: "بعد الأكل",
    createdAt: "2026-12-07T09:41:00.000Z",
    updatedAt: "2026-12-07T09:41:00.000Z",
    ...overrides,
  };
}

function historyResponse(
  overrides: Partial<PatientHistoryResponse> = {},
): PatientHistoryResponse {
  return {
    patient: PATIENT,
    appointments: [],
    visits: [],
    prescriptions: [],
    ...overrides,
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function authValue(user: AuthUser | null): AuthContextValue {
  return {
    user,
    loading: false,
    login: async () => DOCTOR_USER,
    register: async () => DOCTOR_USER,
    logout: async () => undefined,
    setUser: () => undefined,
  };
}

interface RenderOptions {
  user?: AuthUser | null;
  path?: string;
}

function renderPage({
  user = DOCTOR_USER,
  path = "/doctor/patients/01012345678",
}: RenderOptions = {}) {
  return render(
    <AuthContext.Provider value={authValue(user)}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/doctor/patients/:patientId"
            element={<DoctorPatientFilePage />}
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("DoctorPatientFilePage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows a loading state while the patient history is fetched", () => {
    globalThis.fetch = vi.fn(
      () => new Promise<Response>(() => undefined),
    ) as typeof fetch;

    renderPage();

    expect(
      screen.getByText(ar.doctorWorkspace.patientFileLoading),
    ).toBeInTheDocument();
  });

  it("shows the isolation state when the patient is not assigned", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: "NOT_FOUND",
            message: ar.doctorWorkspace.patientNotAssignedBody,
          },
        },
        404,
      ),
    ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: ar.doctorWorkspace.patientNotAssignedTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.patientNotAssignedBody),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ar.doctorWorkspace.backToSchedule }),
    ).toHaveAttribute("href", "/doctor/appointments");
  });

  it("renders the Arabic empty history state", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse(historyResponse())) as typeof fetch;

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: ar.doctorWorkspace.historyEmptyTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.historyEmptyBody),
    ).toBeInTheDocument();
  });

  it("lists appointments, visits, and prescriptions in chronological order", async () => {
    const olderAppointment = makeAppointment({
      id: "appt-older",
      code: "OLDER123",
      startsAt: "2026-10-01T09:00:00.000Z",
      endsAt: "2026-10-01T09:30:00.000Z",
      checkedInAt: "2026-10-01T08:55:00.000Z",
    });
    const newerAppointment = makeAppointment({
      id: "appt-newer",
      code: "NEWER456",
      startsAt: "2026-11-15T11:00:00.000Z",
      endsAt: "2026-11-15T11:30:00.000Z",
      checkedInAt: "2026-11-15T10:55:00.000Z",
    });

    const olderVisit = makeVisit({
      id: "visit-older",
      appointmentId: "appt-older",
      symptomsAr: "أعراض قديمة",
      diagnosisAr: "تشخيص قديم",
      notesAr: "ملاحظات قديمة",
      createdAt: "2026-10-01T09:40:00.000Z",
      updatedAt: "2026-10-01T09:40:00.000Z",
    });
    const newerVisit = makeVisit({
      id: "visit-newer",
      appointmentId: "appt-newer",
      symptomsAr: "أعراض حديثة",
      diagnosisAr: "تشخيص حديث",
      notesAr: "ملاحظات حديثة",
      createdAt: "2026-11-15T11:40:00.000Z",
      updatedAt: "2026-11-15T11:40:00.000Z",
    });

    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        historyResponse({
          appointments: [olderAppointment, newerAppointment],
          visits: [newerVisit, olderVisit],
          prescriptions: [
            makePrescription({
              id: "presc-second",
              visitId: "visit-newer",
              medicationAr: "دواء ثاني",
              createdAt: "2026-11-15T11:42:00.000Z",
              updatedAt: "2026-11-15T11:42:00.000Z",
            }),
            makePrescription({
              id: "presc-first",
              visitId: "visit-newer",
              medicationAr: "دواء أول",
              createdAt: "2026-11-15T11:41:00.000Z",
              updatedAt: "2026-11-15T11:41:00.000Z",
            }),
          ],
        }),
      ),
    ) as typeof fetch;

    renderPage();

    expect(await screen.findByText("أعراض حديثة")).toBeInTheDocument();

    const appointmentsRegion = screen.getByRole("region", {
      name: ar.doctorWorkspace.appointmentsSectionTitle,
    });
    const appointmentsText = appointmentsRegion.textContent ?? "";
    expect(appointmentsText.indexOf("NEWER456")).toBeLessThan(
      appointmentsText.indexOf("OLDER123"),
    );

    const historyRegion = screen.getByRole("region", {
      name: ar.doctorWorkspace.historySectionTitle,
    });
    const historyText = historyRegion.textContent ?? "";
    expect(historyText.indexOf("أعراض حديثة")).toBeLessThan(
      historyText.indexOf("أعراض قديمة"),
    );
    expect(historyText.indexOf("تشخيص حديث")).toBeLessThan(
      historyText.indexOf("تشخيص قديم"),
    );
    expect(historyText.indexOf("ملاحظات حديثة")).toBeLessThan(
      historyText.indexOf("ملاحظات قديمة"),
    );
    expect(historyText.indexOf("دواء أول")).toBeLessThan(
      historyText.indexOf("دواء ثاني"),
    );
    expect(screen.getAllByText(/قرص واحد/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/كل 8 ساعات/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/5 يوم/).length).toBeGreaterThan(0);
  });

  it("blocks visit creation when no appointment is checked in", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        historyResponse({
          appointments: [
            makeAppointment({
              id: "appt-not-checked-in",
              code: "WAIT1234",
              checkedInAt: null,
            }),
          ],
        }),
      ),
    ) as typeof fetch;

    renderPage();

    expect(
      await screen.findByText(ar.doctorWorkspace.noCheckedInAppointmentNotice),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: ar.doctorWorkspace.saveVisitButton,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(ar.doctorWorkspace.symptomsLabel),
    ).not.toBeInTheDocument();
  });

  it("validates and records a visit for a checked-in appointment", async () => {
    const appointment = makeAppointment({
      id: "appt-checked-in",
      code: "CHECK123",
      checkedInAt: "2026-12-07T08:55:00.000Z",
    });
    const requestedUrls: string[] = [];
    const requestBodies: string[] = [];

    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/history")) {
        return Promise.resolve(
          jsonResponse(historyResponse({ appointments: [appointment] })),
        );
      }
      if (typeof init?.body === "string") {
        requestBodies.push(init.body);
        const body = JSON.parse(init.body) as RecordVisitPayload;
        return Promise.resolve(
          jsonResponse(
            {
              visit: makeVisit({
                id: "visit-created",
                appointmentId: appointment.id,
                symptomsAr: body.symptomsAr,
                diagnosisAr: body.diagnosisAr,
                notesAr: body.notesAr,
              }),
            },
            201,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;

    renderPage();

    expect(
      await screen.findByLabelText(ar.doctorWorkspace.symptomsLabel),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: ar.doctorWorkspace.saveVisitButton }),
    );

    expect(
      screen.getByText(ar.doctorWorkspace.invalidSymptoms),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.invalidDiagnosis),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.invalidNotes),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(ar.doctorWorkspace.symptomsLabel), {
      target: { value: "  صداع مستمر  " },
    });
    fireEvent.change(screen.getByLabelText(ar.doctorWorkspace.diagnosisLabel), {
      target: { value: "  صداع توتري  " },
    });
    fireEvent.change(screen.getByLabelText(ar.doctorWorkspace.notesLabel), {
      target: { value: "  الراحة وشرب الماء  " },
    });

    fireEvent.click(
      screen.getByRole("button", { name: ar.doctorWorkspace.saveVisitButton }),
    );

    expect(
      await screen.findByText(ar.doctorWorkspace.visitSavedSuccess),
    ).toBeInTheDocument();
    expect(await screen.findByText("صداع توتري")).toBeInTheDocument();
    expect(screen.getByText("صداع مستمر")).toBeInTheDocument();
    expect(screen.getByText("الراحة وشرب الماء")).toBeInTheDocument();

    expect(
      requestedUrls.some((url) =>
        url.endsWith("/doctor/appointments/CHECK123/visits"),
      ),
    ).toBe(true);
    expect(requestBodies).toHaveLength(1);
    expect(JSON.parse(requestBodies[0])).toEqual({
      symptomsAr: "صداع مستمر",
      diagnosisAr: "صداع توتري",
      notesAr: "الراحة وشرب الماء",
    });
  });

  it("only allows the authoring doctor to edit a visit", async () => {
    const authorVisit = makeVisit({
      id: "visit-author",
      appointmentId: "appt-author",
      symptomsAr: "أعراض قابلة للتعديل",
      diagnosisAr: "تشخيص قبل التعديل",
    });
    const otherVisit = makeVisit({
      id: "visit-other",
      appointmentId: "appt-other",
      authorId: OTHER_DOCTOR_ID,
      symptomsAr: "أعراض طبيب آخر",
      diagnosisAr: "تشخيص طبيب آخر",
    });
    const requestBodies: string[] = [];

    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/history")) {
        return Promise.resolve(
          jsonResponse(
            historyResponse({
              appointments: [
                makeAppointment({
                  id: "appt-author",
                  code: "AUTH1234",
                  checkedInAt: "2026-12-07T08:55:00.000Z",
                }),
                makeAppointment({
                  id: "appt-other",
                  code: "OTHR5678",
                  checkedInAt: "2026-12-07T09:55:00.000Z",
                }),
              ],
              visits: [authorVisit, otherVisit],
            }),
          ),
        );
      }
      if (typeof init?.body === "string") {
        requestBodies.push(init.body);
        const body = JSON.parse(init.body) as Partial<RecordVisitPayload>;
        return Promise.resolve(
          jsonResponse({
            visit: {
              ...authorVisit,
              diagnosisAr: body.diagnosisAr ?? authorVisit.diagnosisAr,
              updatedAt: "2026-12-07T10:30:00.000Z",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;

    renderPage();

    expect(await screen.findByText("أعراض قابلة للتعديل")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", {
        name: ar.doctorWorkspace.editVisitButton,
      }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("button", {
        name: ar.doctorWorkspace.addPrescriptionButton,
      }),
    ).toHaveLength(1);
    expect(
      screen.getByText(ar.doctorWorkspace.readOnlyAuthorBadge),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.editVisitButton,
      }),
    );

    const diagnosisField = screen.getByLabelText(
      ar.doctorWorkspace.diagnosisLabel,
    );
    expect(diagnosisField).toHaveValue("تشخيص قبل التعديل");
    fireEvent.change(diagnosisField, {
      target: { value: "تشخيص بعد التعديل" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.saveVisitEditButton,
      }),
    );

    expect(
      await screen.findByText(ar.doctorWorkspace.visitUpdatedSuccess),
    ).toBeInTheDocument();
    expect(screen.getByText("تشخيص بعد التعديل")).toBeInTheDocument();
    expect(JSON.parse(requestBodies[0])).toEqual({
      symptomsAr: "أعراض قابلة للتعديل",
      diagnosisAr: "تشخيص بعد التعديل",
      notesAr: "ملاحظات الزيارة",
    });
  });

  it("maps server validation fields and surfaces forbidden visit edits", async () => {
    const visit = makeVisit({
      id: "visit-author",
      appointmentId: "appt-author",
      diagnosisAr: "تشخيص قبل التعديل",
    });
    let patchAttempt = 0;

    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/history")) {
        return Promise.resolve(
          jsonResponse(
            historyResponse({
              appointments: [
                makeAppointment({
                  id: "appt-author",
                  code: "AUTH1234",
                  checkedInAt: "2026-12-07T08:55:00.000Z",
                }),
              ],
              visits: [visit],
            }),
          ),
        );
      }
      if (init?.method === "PATCH") {
        patchAttempt += 1;
        if (patchAttempt === 1) {
          return Promise.resolve(
            jsonResponse(
              {
                error: {
                  code: "VALIDATION_ERROR",
                  message: "بيانات الزيارة غير صحيحة",
                  fields: { symptomsAr: "الأعراض غير صالحة" },
                },
              },
              422,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "FORBIDDEN",
                message: "لا يمكن تعديل زيارة سجلها طبيب آخر",
              },
            },
            403,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", {
        name: ar.doctorWorkspace.editVisitButton,
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.saveVisitEditButton,
      }),
    );

    expect(await screen.findByText("الأعراض غير صالحة")).toBeInTheDocument();
    expect(screen.getByText("بيانات الزيارة غير صحيحة")).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.visitSaveErrorTitle),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.saveVisitEditButton,
      }),
    );

    expect(
      await screen.findByText("لا يمكن تعديل زيارة سجلها طبيب آخر"),
    ).toBeInTheDocument();
  });

  it("validates a prescription, maps server fields, and attaches it to the visit", async () => {
    const visit = makeVisit({
      id: "visit-author",
      appointmentId: "appt-author",
    });
    const requestedBodies: string[] = [];
    let prescriptionAttempt = 0;

    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/history")) {
        return Promise.resolve(
          jsonResponse(
            historyResponse({
              appointments: [
                makeAppointment({
                  id: "appt-author",
                  code: "AUTH1234",
                  checkedInAt: "2026-12-07T08:55:00.000Z",
                }),
              ],
              visits: [visit],
            }),
          ),
        );
      }
      if (url.includes("/prescriptions") && typeof init?.body === "string") {
        prescriptionAttempt += 1;
        requestedBodies.push(init.body);
        if (prescriptionAttempt === 1) {
          return Promise.resolve(
            jsonResponse(
              {
                error: {
                  code: "VALIDATION_ERROR",
                  message: "بيانات الدواء غير صحيحة",
                  fields: { doseAr: "جرعة غير صالحة من الخادم" },
                },
              },
              422,
            ),
          );
        }
        const body = JSON.parse(init.body) as AddPrescriptionPayload;
        return Promise.resolve(
          jsonResponse(
            {
              prescription: makePrescription({
                id: "presc-created",
                visitId: visit.id,
                medicationAr: body.medicationAr,
                doseAr: body.doseAr,
                frequencyAr: body.frequencyAr,
                durationDays: body.durationDays,
                notesAr: body.notesAr ?? null,
              }),
            },
            201,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", {
        name: ar.doctorWorkspace.addPrescriptionButton,
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.savePrescriptionButton,
      }),
    );

    expect(
      screen.getByText(ar.doctorWorkspace.invalidMedication),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.invalidDose),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.invalidFrequency),
    ).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.invalidDuration),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText(ar.doctorWorkspace.medicationLabel),
      { target: { value: "باراسيتامول 500" } },
    );
    fireEvent.change(screen.getByLabelText(ar.doctorWorkspace.doseLabel), {
      target: { value: "قرص واحد" },
    });
    fireEvent.change(screen.getByLabelText(ar.doctorWorkspace.frequencyLabel), {
      target: { value: "كل 8 ساعات" },
    });
    fireEvent.change(screen.getByLabelText(ar.doctorWorkspace.durationLabel), {
      target: { value: "5" },
    });
    fireEvent.change(
      screen.getByLabelText(ar.doctorWorkspace.prescriptionNotesLabel),
      { target: { value: "بعد الأكل" } },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.savePrescriptionButton,
      }),
    );

    expect(
      await screen.findByText("جرعة غير صالحة من الخادم"),
    ).toBeInTheDocument();
    expect(screen.getByText("بيانات الدواء غير صحيحة")).toBeInTheDocument();
    expect(
      screen.getByText(ar.doctorWorkspace.prescriptionSaveErrorTitle),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: ar.doctorWorkspace.savePrescriptionButton,
      }),
    );

    expect(
      await screen.findByText(ar.doctorWorkspace.prescriptionSavedSuccess),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("باراسيتامول 500")).toBeInTheDocument();
    });
    expect(screen.getByText(/قرص واحد/)).toBeInTheDocument();
    expect(screen.getByText(/كل 8 ساعات/)).toBeInTheDocument();
    expect(screen.getByText(/5 يوم/)).toBeInTheDocument();

    expect(requestedBodies).toHaveLength(2);
    expect(JSON.parse(requestedBodies[1])).toEqual({
      medicationAr: "باراسيتامول 500",
      doseAr: "قرص واحد",
      frequencyAr: "كل 8 ساعات",
      durationDays: 5,
      notesAr: "بعد الأكل",
    });
  });
});
