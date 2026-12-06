import { Link } from "react-router-dom";
import { listMyRecords } from "../api/recordsApi";
import type { PatientRecord } from "../api/types";
import { Card } from "../components/Card";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Layout } from "../components/Layout";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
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

function RecordCard({ record }: { record: PatientRecord }) {
  const { appointment, visit, prescriptions } = record;

  return (
    <Card>
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
        <div>
          <h3 className="h5 fw-bold mb-1">{appointment.doctor.nameAr}</h3>
          <p className="text-secondary small mb-0">
            {`${appointment.doctor.titleAr} — ${appointment.doctor.clinicName}`}
          </p>
        </div>
        <div className="text-secondary small fw-semibold">
          {formatCairoSlotSummary(appointment.startsAt)}
        </div>
      </div>

      <TextBlock label={ar.myRecords.symptomsLabel} value={visit.symptomsAr} />
      <TextBlock
        label={ar.myRecords.diagnosisLabel}
        value={visit.diagnosisAr}
      />
      <TextBlock label={ar.myRecords.notesLabel} value={visit.notesAr} />

      <div className="border-top pt-3 mt-4">
        <h4 className="h6 fw-bold mb-3">{ar.myRecords.prescriptionsTitle}</h4>
        {prescriptions.length === 0 ? (
          <p className="text-secondary small mb-0">
            {ar.myRecords.noPrescriptions}
          </p>
        ) : (
          <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
            {prescriptions.map((prescription) => (
              <li key={prescription.id} className="rounded-3 bg-light p-3">
                <div className="fw-bold mb-1">{prescription.medicationAr}</div>
                <div className="small text-secondary d-flex flex-wrap gap-3">
                  <span>
                    {`${ar.myRecords.doseLabel}: ${prescription.doseAr}`}
                  </span>
                  <span>
                    {`${ar.myRecords.frequencyLabel}: ${prescription.frequencyAr}`}
                  </span>
                  <span>
                    {`${ar.myRecords.durationLabel}: ${prescription.durationDays} ${ar.myRecords.durationSuffix}`}
                  </span>
                </div>
                {prescription.notesAr && (
                  <div className="small mt-2">
                    {`${ar.myRecords.prescriptionNotesLabel}: ${prescription.notesAr}`}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

export default function MyRecordsPage() {
  const { data, loading, error, retry } = useAsyncQuery(
    "my-records",
    listMyRecords,
  );

  const records = [...(data?.records ?? [])].sort((a, b) =>
    b.appointment.startsAt.localeCompare(a.appointment.startsAt),
  );

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-12 col-lg-9">
              <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-4">
                <div>
                  <h1 className="h2 fw-bold mb-1">{ar.myRecords.pageTitle}</h1>
                  <p className="text-secondary mb-0">
                    {ar.myRecords.pageSubtitle}
                  </p>
                </div>
                <Link to="/my-appointments" className="btn cf-btn-outline">
                  {ar.myRecords.backToAppointments}
                </Link>
              </div>

              {loading && !data && (
                <Spinner label={ar.myRecords.loadingLabel} />
              )}

              {error && !data && (
                <ErrorState
                  title={ar.myRecords.errorTitle}
                  message={error.message}
                  onRetry={retry}
                />
              )}

              {data && records.length === 0 && (
                <EmptyState
                  title={ar.myRecords.emptyTitle}
                  description={ar.myRecords.emptyBody}
                />
              )}

              {data && records.length > 0 && (
                <div className="d-flex flex-column gap-3">
                  {records.map((record) => (
                    <RecordCard key={record.visit.id} record={record} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
