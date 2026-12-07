import { useCallback, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  addDoctorPrescription,
  getDoctorPatientHistory,
  recordDoctorVisit,
  updateDoctorVisit,
} from "../api/doctorApi";
import type {
  AddPrescriptionPayload,
  DoctorVisitDto,
  PrescriptionRecord,
  QueueAppointmentDto,
  RecordVisitPayload,
  UpdateVisitPayload,
} from "../api/types";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { DoctorVisitForm } from "../components/DoctorVisitForm";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { CalendarIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { PrescriptionForm } from "../components/PrescriptionForm";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import {
  formatAppointmentStatus,
  formatCheckInBadgeLabel,
  formatPaymentBadgeLabel,
  getCheckInBadgeClass,
  getPaymentBadgeClass,
  getStatusBadgeClass,
} from "../utils/appointmentFormat";
import { formatCairoSlotSummary } from "../utils/dateTime";

function TextBlock({ label, value }: { label: string; value: string }) {
  if (!value.trim()) {
    return null;
  }
  return (
    <div className="mb-3">
      <div className="small text-secondary fw-semibold mb-1">{label}</div>
      <p className="mb-0">{value}</p>
    </div>
  );
}

function AppointmentCard({
  appointment,
}: {
  appointment: QueueAppointmentDto;
}) {
  return (
    <Card>
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
        <div>
          <div className="fw-bold d-flex align-items-center gap-2">
            <CalendarIcon className="text-primary flex-shrink-0" />
            <span>{formatCairoSlotSummary(appointment.startsAt)}</span>
          </div>
          <div className="small text-secondary mt-1">
            {`${ar.booking.codeLabel}: `}
            <span className="cf-ltr-inline fw-semibold">
              {appointment.code}
            </span>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <span
            className={`cf-badge ${getStatusBadgeClass(appointment.status)}`}
          >
            {`${ar.booking.appointmentStatusLabel}: ${formatAppointmentStatus(
              appointment.status,
            )}`}
          </span>
          <span
            className={`cf-badge ${getPaymentBadgeClass(
              appointment.paymentStatus,
            )}`}
          >
            {`${ar.booking.paymentBadgeLabel}: ${formatPaymentBadgeLabel(
              appointment.paymentMethod,
              appointment.paymentStatus,
            )}`}
          </span>
          <span
            className={`cf-badge ${getCheckInBadgeClass(
              appointment.checkedInAt,
            )}`}
          >
            {`${ar.booking.checkInBadgeLabel}: ${formatCheckInBadgeLabel(
              appointment.checkedInAt,
            )}`}
          </span>
        </div>
      </div>
    </Card>
  );
}

interface VisitCardProps {
  visit: DoctorVisitDto;
  prescriptions: PrescriptionRecord[];
  isAuthor: boolean;
  editing: boolean;
  addingPrescription: boolean;
  onToggleEdit: () => void;
  onCancelEdit: () => void;
  onSubmitEdit: (payload: UpdateVisitPayload) => Promise<void>;
  onTogglePrescription: () => void;
  onCancelPrescription: () => void;
  onSubmitPrescription: (payload: AddPrescriptionPayload) => Promise<void>;
}

function VisitCard({
  visit,
  prescriptions,
  isAuthor,
  editing,
  addingPrescription,
  onToggleEdit,
  onCancelEdit,
  onSubmitEdit,
  onTogglePrescription,
  onCancelPrescription,
  onSubmitPrescription,
}: VisitCardProps) {
  return (
    <Card>
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
        <div>
          <div className="small text-secondary fw-semibold mb-1">
            {ar.doctorWorkspace.visitCreatedLabel}
          </div>
          <div className="fw-bold">
            {formatCairoSlotSummary(visit.createdAt)}
          </div>
        </div>

        {isAuthor ? (
          <div className="d-flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              aria-expanded={editing}
              onClick={onToggleEdit}
            >
              {ar.doctorWorkspace.editVisitButton}
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-expanded={addingPrescription}
              onClick={onTogglePrescription}
            >
              {ar.doctorWorkspace.addPrescriptionButton}
            </Button>
          </div>
        ) : (
          <span className="cf-badge cf-badge-neutral">
            {ar.doctorWorkspace.readOnlyAuthorBadge}
          </span>
        )}
      </div>

      {editing ? (
        <div className="cf-muted-box p-3 mb-3">
          <DoctorVisitForm
            key={`edit-${visit.id}`}
            initialValues={{
              symptomsAr: visit.symptomsAr,
              diagnosisAr: visit.diagnosisAr,
              notesAr: visit.notesAr,
            }}
            submitLabel={ar.doctorWorkspace.saveVisitEditButton}
            submittingLabel={ar.doctorWorkspace.savingVisitButton}
            errorTitle={ar.doctorWorkspace.visitSaveErrorTitle}
            onSubmit={onSubmitEdit}
            onCancel={onCancelEdit}
            cancelLabel={ar.doctorWorkspace.cancelEditButton}
          />
        </div>
      ) : (
        <>
          <TextBlock
            label={ar.doctorWorkspace.symptomsLabel}
            value={visit.symptomsAr}
          />
          <TextBlock
            label={ar.doctorWorkspace.diagnosisLabel}
            value={visit.diagnosisAr}
          />
          <TextBlock
            label={ar.doctorWorkspace.notesLabel}
            value={visit.notesAr}
          />
        </>
      )}

      <div className="small text-secondary mb-3">
        {`${ar.doctorWorkspace.visitUpdatedLabel}: `}
        {formatCairoSlotSummary(visit.updatedAt)}
      </div>

      <div className="border-top pt-3 mt-3">
        <h4 className="h6 fw-bold mb-3">
          {ar.doctorWorkspace.prescriptionsTitle}
        </h4>

        {prescriptions.length === 0 ? (
          <p className="text-secondary small mb-0">
            {ar.doctorWorkspace.noPrescriptions}
          </p>
        ) : (
          <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
            {prescriptions.map((prescription) => (
              <li key={prescription.id} className="cf-muted-box p-3">
                <div className="fw-bold mb-1">{prescription.medicationAr}</div>
                <div className="small text-secondary d-flex flex-wrap gap-3">
                  <span>
                    {`${ar.doctorWorkspace.doseLabel}: ${prescription.doseAr}`}
                  </span>
                  <span>
                    {`${ar.doctorWorkspace.frequencyLabel}: ${prescription.frequencyAr}`}
                  </span>
                  <span>
                    {`${ar.doctorWorkspace.durationLabel}: ${prescription.durationDays} ${ar.doctorWorkspace.durationSuffix}`}
                  </span>
                </div>
                {prescription.notesAr && (
                  <div className="small mt-2">
                    {`${ar.doctorWorkspace.prescriptionNotesLabel}: ${prescription.notesAr}`}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {isAuthor && addingPrescription && (
          <div className="cf-muted-box p-3 mt-3">
            <PrescriptionForm
              key={`prescription-${visit.id}`}
              submitLabel={ar.doctorWorkspace.savePrescriptionButton}
              submittingLabel={ar.doctorWorkspace.savingPrescriptionButton}
              errorTitle={ar.doctorWorkspace.prescriptionSaveErrorTitle}
              onSubmit={onSubmitPrescription}
              onCancel={onCancelPrescription}
              cancelLabel={ar.doctorWorkspace.cancelEditButton}
            />
          </div>
        )}
      </div>
    </Card>
  );
}

interface LocalClinicalState {
  patientId: string;
  createdVisits: DoctorVisitDto[];
  updatedVisits: Record<string, DoctorVisitDto>;
  addedPrescriptions: PrescriptionRecord[];
}

function createEmptyLocalState(patientId: string): LocalClinicalState {
  return {
    patientId,
    createdVisits: [],
    updatedVisits: {},
    addedPrescriptions: [],
  };
}

export default function DoctorPatientFilePage() {
  const { patientId = "" } = useParams<{ patientId: string }>();
  const [searchParams] = useSearchParams();
  const requestedCode = searchParams.get("code") ?? "";
  const { user } = useAuth();

  const loadHistory = useCallback(
    () => getDoctorPatientHistory(patientId),
    [patientId],
  );
  const { data, loading, error, retry } = useAsyncQuery(
    `doctor-patient-history:${patientId}`,
    loadHistory,
  );

  const [localState, setLocalState] = useState<LocalClinicalState>(() =>
    createEmptyLocalState(patientId),
  );
  const [selectedCode, setSelectedCode] = useState("");
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [prescriptionVisitId, setPrescriptionVisitId] = useState<string | null>(
    null,
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const local =
    localState.patientId === patientId
      ? localState
      : createEmptyLocalState(patientId);

  const updateLocal = useCallback(
    (updater: (previous: LocalClinicalState) => LocalClinicalState) => {
      setLocalState((previous) => {
        const base =
          previous.patientId === patientId
            ? previous
            : createEmptyLocalState(patientId);
        return updater(base);
      });
    },
    [patientId],
  );

  const appointments = useMemo(() => data?.appointments ?? [], [data]);

  const visits = useMemo(() => {
    const map = new Map<string, DoctorVisitDto>();
    for (const visit of data?.visits ?? []) {
      map.set(visit.id, visit);
    }
    for (const visit of local.createdVisits) {
      map.set(visit.id, visit);
    }
    for (const visit of Object.values(local.updatedVisits)) {
      map.set(visit.id, visit);
    }
    return [...map.values()];
  }, [data, local]);

  const prescriptions = useMemo(() => {
    const map = new Map<string, PrescriptionRecord>();
    for (const prescription of data?.prescriptions ?? []) {
      map.set(prescription.id, prescription);
    }
    for (const prescription of local.addedPrescriptions) {
      map.set(prescription.id, prescription);
    }
    return [...map.values()];
  }, [data, local]);

  const eligibleAppointments = useMemo(
    () =>
      appointments.filter(
        (appointment) =>
          appointment.status === "confirmed" &&
          appointment.checkedInAt !== null &&
          !visits.some((visit) => visit.appointmentId === appointment.id),
      ),
    [appointments, visits],
  );

  const activeCode = useMemo(() => {
    if (eligibleAppointments.some((item) => item.code === selectedCode)) {
      return selectedCode;
    }
    if (
      requestedCode &&
      eligibleAppointments.some((item) => item.code === requestedCode)
    ) {
      return requestedCode;
    }
    return eligibleAppointments[0]?.code ?? "";
  }, [eligibleAppointments, selectedCode, requestedCode]);

  const sortedAppointments = useMemo(
    () =>
      [...appointments].sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
    [appointments],
  );

  const sortedVisits = useMemo(
    () => [...visits].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [visits],
  );

  const prescriptionsByVisit = useMemo(() => {
    const map = new Map<string, PrescriptionRecord[]>();
    const sorted = [...prescriptions].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    for (const prescription of sorted) {
      const list = map.get(prescription.visitId) ?? [];
      list.push(prescription);
      map.set(prescription.visitId, list);
    }
    return map;
  }, [prescriptions]);

  const handleCreateVisit = async (payload: RecordVisitPayload) => {
    if (!activeCode) {
      return;
    }
    const visit = await recordDoctorVisit(activeCode, payload);
    updateLocal((previous) => ({
      ...previous,
      createdVisits: [visit, ...previous.createdVisits],
    }));
    setSuccessMessage(ar.doctorWorkspace.visitSavedSuccess);
  };

  const handleUpdateVisit = async (
    visitId: string,
    payload: UpdateVisitPayload,
  ) => {
    const updated = await updateDoctorVisit(visitId, payload);
    updateLocal((previous) => ({
      ...previous,
      updatedVisits: {
        ...previous.updatedVisits,
        [updated.id]: updated,
      },
    }));
    setEditingVisitId(null);
    setSuccessMessage(ar.doctorWorkspace.visitUpdatedSuccess);
  };

  const handleAddPrescription = async (
    visitId: string,
    payload: AddPrescriptionPayload,
  ) => {
    const prescription = await addDoctorPrescription(visitId, payload);
    updateLocal((previous) => ({
      ...previous,
      addedPrescriptions: [...previous.addedPrescriptions, prescription],
    }));
    setPrescriptionVisitId(null);
    setSuccessMessage(ar.doctorWorkspace.prescriptionSavedSuccess);
  };

  const toggleEdit = (visitId: string) => {
    setPrescriptionVisitId(null);
    setEditingVisitId((current) => (current === visitId ? null : visitId));
  };

  const togglePrescription = (visitId: string) => {
    setEditingVisitId(null);
    setPrescriptionVisitId((current) => (current === visitId ? null : visitId));
  };

  const notAssigned = error?.status === 404;

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-12 col-lg-10">
              <div className="mb-4">
                <h1 className="h2 fw-bold mb-1">
                  {ar.doctorWorkspace.patientFileTitle}
                </h1>
              </div>

              {loading && (
                <Spinner label={ar.doctorWorkspace.patientFileLoading} />
              )}

              {!loading && notAssigned && (
                <EmptyState
                  title={ar.doctorWorkspace.patientNotAssignedTitle}
                  description={ar.doctorWorkspace.patientNotAssignedBody}
                  action={
                    <Link
                      to="/doctor/appointments"
                      className="btn cf-btn-primary"
                    >
                      {ar.doctorWorkspace.backToSchedule}
                    </Link>
                  }
                />
              )}

              {!loading && error && !notAssigned && (
                <ErrorState
                  title={ar.doctorWorkspace.patientFileErrorTitle}
                  message={error.message}
                  onRetry={retry}
                />
              )}

              {!loading && data && (
                <div className="d-flex flex-column gap-4">
                  <Card>
                    <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
                      <div>
                        <h2 className="h4 fw-bold mb-1">{data.patient.name}</h2>
                        <div className="text-secondary small">
                          {`${ar.booking.patientPhoneLabel}: `}
                          <span className="cf-ltr-inline fw-semibold">
                            {data.patient.phone}
                          </span>
                        </div>
                      </div>
                      <Link
                        to="/doctor/appointments"
                        className="btn cf-btn-outline"
                      >
                        {ar.doctorWorkspace.backToSchedule}
                      </Link>
                    </div>
                  </Card>

                  {successMessage && (
                    <Alert variant="success">{successMessage}</Alert>
                  )}

                  <section aria-labelledby="record-visit-title">
                    <h2 id="record-visit-title" className="h4 fw-bold mb-3">
                      {ar.doctorWorkspace.recordVisitTitle}
                    </h2>

                    {eligibleAppointments.length === 0 ? (
                      <Alert variant="info">
                        {ar.doctorWorkspace.noCheckedInAppointmentNotice}
                      </Alert>
                    ) : (
                      <Card>
                        <FormField
                          id="doctor-visit-appointment"
                          label={ar.doctorWorkspace.recordVisitAppointmentLabel}
                        >
                          {({ id, describedBy }) => (
                            <select
                              id={id}
                              className="form-select cf-form-control"
                              value={activeCode}
                              aria-describedby={describedBy}
                              onChange={(event) =>
                                setSelectedCode(event.target.value)
                              }
                            >
                              {eligibleAppointments.map((appointment) => (
                                <option
                                  key={appointment.id}
                                  value={appointment.code}
                                >
                                  {`${formatCairoSlotSummary(
                                    appointment.startsAt,
                                  )} — ${appointment.code}`}
                                </option>
                              ))}
                            </select>
                          )}
                        </FormField>

                        <DoctorVisitForm
                          key={`create-${activeCode}`}
                          submitLabel={ar.doctorWorkspace.saveVisitButton}
                          submittingLabel={ar.doctorWorkspace.savingVisitButton}
                          errorTitle={ar.doctorWorkspace.visitSaveErrorTitle}
                          onSubmit={handleCreateVisit}
                        />
                      </Card>
                    )}
                  </section>

                  <section aria-labelledby="patient-appointments-title">
                    <h2
                      id="patient-appointments-title"
                      className="h4 fw-bold mb-3"
                    >
                      {ar.doctorWorkspace.appointmentsSectionTitle}
                    </h2>
                    <div className="d-flex flex-column gap-3">
                      {sortedAppointments.map((appointment) => (
                        <AppointmentCard
                          key={appointment.id}
                          appointment={appointment}
                        />
                      ))}
                    </div>
                  </section>

                  <section aria-labelledby="patient-history-title">
                    <h2 id="patient-history-title" className="h4 fw-bold mb-3">
                      {ar.doctorWorkspace.historySectionTitle}
                    </h2>

                    {sortedVisits.length === 0 ? (
                      <Card className="text-center py-4">
                        <h3 className="h5 fw-bold mb-2">
                          {ar.doctorWorkspace.historyEmptyTitle}
                        </h3>
                        <p
                          className="text-secondary mb-0 mx-auto"
                          style={{ maxWidth: "44ch" }}
                        >
                          {ar.doctorWorkspace.historyEmptyBody}
                        </p>
                      </Card>
                    ) : (
                      <div className="d-flex flex-column gap-3">
                        {sortedVisits.map((visit) => (
                          <VisitCard
                            key={visit.id}
                            visit={visit}
                            prescriptions={
                              prescriptionsByVisit.get(visit.id) ?? []
                            }
                            isAuthor={visit.authorId === user?.id}
                            editing={editingVisitId === visit.id}
                            addingPrescription={
                              prescriptionVisitId === visit.id
                            }
                            onToggleEdit={() => toggleEdit(visit.id)}
                            onCancelEdit={() => setEditingVisitId(null)}
                            onSubmitEdit={(payload) =>
                              handleUpdateVisit(visit.id, payload)
                            }
                            onTogglePrescription={() =>
                              togglePrescription(visit.id)
                            }
                            onCancelPrescription={() =>
                              setPrescriptionVisitId(null)
                            }
                            onSubmitPrescription={(payload) =>
                              handleAddPrescription(visit.id, payload)
                            }
                          />
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
