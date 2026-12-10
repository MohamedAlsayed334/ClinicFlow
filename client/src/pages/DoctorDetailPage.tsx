import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchDoctorById, fetchDoctorSlots } from "../api/publicApi";
import { BookingFormSection } from "../components/BookingFormSection";
import { Card } from "../components/Card";
import { DoctorImage } from "../components/DoctorImage";
import { DoctorHeaderBadges } from "../components/DoctorProfileMeta";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { ClockIcon, MapPinIcon, WalletIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import {
  formatDoctorClinicLocation,
  formatDoctorExperience,
} from "../utils/doctorFormat";
import { buildSevenCairoDays, formatCairoSlotTime } from "../utils/dateTime";

interface SlotSelection {
  doctorId: string;
  date: string | null;
  slot: string | null;
}

export default function DoctorDetailPage() {
  const { id = "" } = useParams<{ id: string }>();

  const [selection, setSelection] = useState<SlotSelection>({
    doctorId: id,
    date: null,
    slot: null,
  });
  const [slotTakenMessage, setSlotTakenMessage] = useState<string | null>(null);

  const loadDoctor = useCallback(() => fetchDoctorById(id), [id]);
  const loadSlots = useCallback(() => fetchDoctorSlots(id), [id]);

  const doctorQuery = useAsyncQuery(`doctor-profile:${id}`, loadDoctor);
  const slotsQuery = useAsyncQuery(`doctor-slots:${id}`, loadSlots);

  const doctor = doctorQuery.data;
  const daysWithSlots = slotsQuery.data?.days ?? [];

  const sevenCairoDays = buildSevenCairoDays();
  const slotsByDate = new Map(daysWithSlots.map((day) => [day.date, day]));
  const totalAvailableSlots = daysWithSlots.reduce(
    (sum, day) => sum + day.slots.length,
    0,
  );

  const scopedSelection =
    selection.doctorId === id
      ? selection
      : { doctorId: id, date: null, slot: null };

  const firstAvailableDay = sevenCairoDays.find(
    (day) => (slotsByDate.get(day.date)?.slots.length ?? 0) > 0,
  );
  const activeDate =
    scopedSelection.date &&
    (slotsByDate.get(scopedSelection.date)?.slots.length ?? 0) > 0
      ? scopedSelection.date
      : (firstAvailableDay?.date ?? sevenCairoDays[0]?.date ?? "");
  const activeDaySlots = slotsByDate.get(activeDate)?.slots ?? [];
  const selectedSlot = scopedSelection.slot;

  const scheduleByWeekday = new Map(
    (doctor?.weeklySchedule ?? []).map((entry) => [entry.dayOfWeek, entry]),
  );

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="mb-3">
            <Link to="/doctors" className="btn cf-btn-ghost px-2">
              <span>→</span>
              <span>{ar.common.backToDoctors}</span>
            </Link>
          </div>

          {doctorQuery.loading ? (
            <Spinner label={ar.doctorDetail.loadingTitle} />
          ) : doctorQuery.error ? (
            doctorQuery.error.status === 404 ? (
              <EmptyState
                title={ar.doctorDetail.notFoundTitle}
                description={
                  doctorQuery.error.message &&
                  doctorQuery.error.message !== ar.doctorDetail.notFoundTitle
                    ? doctorQuery.error.message
                    : ar.doctorDetail.notFoundBody
                }
                action={
                  <Link to="/doctors" className="btn cf-btn-primary">
                    {ar.common.backToDoctors}
                  </Link>
                }
              />
            ) : (
              <ErrorState
                title={ar.doctorDetail.errorTitle}
                message={doctorQuery.error.message}
                onRetry={doctorQuery.retry}
              />
            )
          ) : !doctor ? (
            <EmptyState
              title={ar.doctorDetail.notFoundTitle}
              description={ar.doctorDetail.notFoundBody}
            />
          ) : (
            <>
              <div className="row g-4 align-items-start mb-4">
                <div className="col-12 col-lg-8">
                  <Card className="h-100">
                    <div className="d-flex flex-column flex-sm-row align-items-start gap-3 gap-md-4">
                      <DoctorImage
                        nameAr={doctor.nameAr}
                        imageUrl={doctor.imageUrl}
                        size="lg"
                      />
                      <div className="flex-grow-1 min-w-0">
                        <DoctorHeaderBadges doctor={doctor} />
                        <h1 className="h3 fw-bold mb-1">{doctor.nameAr}</h1>
                        <p className="text-secondary mb-2">{doctor.titleAr}</p>
                        <div className="small fw-semibold text-primary mb-3">
                          {formatDoctorExperience(doctor.yearsOfExperience)}
                        </div>

                        <div className="row g-2">
                          <div className="col-12 col-md-6">
                            <div className="cf-info-row">
                              <MapPinIcon className="flex-shrink-0 mt-1 text-primary" />
                              <span>{formatDoctorClinicLocation(doctor)}</span>
                            </div>
                          </div>
                          <div className="col-12 col-md-6">
                            <div className="cf-info-row">
                              <WalletIcon className="flex-shrink-0 mt-1 text-primary" />
                              <span>
                                {`${ar.doctors.consultationFeeLabel}: `}
                                <strong className="cf-ltr-inline">
                                  {`${doctor.consultationFee} ${ar.common.currency}`}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>

                <div className="col-12 col-lg-4">
                  <Card className="h-100">
                    <h2 className="h5 fw-bold mb-3">
                      {ar.doctorDetail.weeklyScheduleTitle}
                    </h2>
                    <div>
                      {ar.weekdays.map((weekdayName, dayIndex) => {
                        const entry = scheduleByWeekday.get(dayIndex);
                        return (
                          <div key={weekdayName} className="cf-schedule-row">
                            <span className="fw-semibold">{weekdayName}</span>
                            {entry ? (
                              <span className="cf-ltr-inline text-primary fw-semibold">
                                {`${entry.startTime} - ${entry.endTime}`}
                              </span>
                            ) : (
                              <span className="text-secondary small">
                                {ar.doctorDetail.dayOff}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </div>
              </div>

              {doctor.bioAr ||
              doctor.servicesAr.length > 0 ||
              doctor.languagesAr.length > 0 ? (
                <div className="row mb-4">
                  <div className="col-12">
                    <Card>
                      <h2 className="h5 fw-bold mb-2">
                        {ar.doctorDetail.aboutDoctorTitle}
                      </h2>
                      {doctor.bioAr && (
                        <p className="text-secondary mb-3">{doctor.bioAr}</p>
                      )}
                      {doctor.servicesAr.length > 0 && (
                        <div className="mb-3">
                          <div className="fw-semibold mb-2">
                            {ar.doctorDetail.servicesTitle}
                          </div>
                          <div className="cf-chip-group">
                            {doctor.servicesAr.map((service) => (
                              <span key={service} className="cf-specialty-pill">
                                {service}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {doctor.languagesAr.length > 0 && (
                        <div>
                          <div className="fw-semibold mb-2">
                            {ar.doctorDetail.languagesTitle}
                          </div>
                          <div className="cf-chip-group">
                            {doctor.languagesAr.map((language) => (
                              <span
                                key={language}
                                className="cf-specialty-pill"
                              >
                                {language}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              ) : null}

              <div className="row justify-content-center">
                <div className="col-12 col-lg-10">
                  <Card>
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                      <div>
                        <h2 className="h4 fw-bold mb-1">
                          {ar.doctorDetail.bookingSectionTitle}
                        </h2>
                        <p className="text-secondary small mb-0">
                          {ar.doctorDetail.bookingSectionSubtitle}
                        </p>
                      </div>
                      <span className="cf-specialty-pill">
                        <ClockIcon size={15} className="me-1" />
                        <span>{ar.doctorDetail.slotDurationLabel}</span>
                      </span>
                    </div>

                    {slotsQuery.loading ? (
                      <Spinner />
                    ) : slotsQuery.error ? (
                      <ErrorState
                        title={ar.doctorDetail.slotsErrorTitle}
                        message={slotsQuery.error.message}
                        onRetry={slotsQuery.retry}
                      />
                    ) : (
                      <>
                        <div className="mb-4">
                          <div className="fw-semibold mb-2">
                            {ar.doctorDetail.chooseDayLabel}
                          </div>
                          <div className="cf-chip-group">
                            {sevenCairoDays.map((day) => {
                              const daySlotsCount =
                                slotsByDate.get(day.date)?.slots.length ?? 0;
                              const isSelected = activeDate === day.date;
                              const isActiveDay =
                                isSelected && daySlotsCount > 0;
                              const prefixLabel = day.isToday
                                ? ar.doctorDetail.dayChipToday
                                : day.isTomorrow
                                  ? ar.doctorDetail.dayChipTomorrow
                                  : day.weekdayName;

                              return (
                                <button
                                  key={day.date}
                                  type="button"
                                  data-testid="cairo-day-chip"
                                  disabled={daySlotsCount === 0}
                                  aria-pressed={isSelected}
                                  className={`cf-day-chip ${
                                    isActiveDay ? "cf-day-chip-active" : ""
                                  }`.trim()}
                                  onClick={() => {
                                    setSlotTakenMessage(null);
                                    setSelection({
                                      doctorId: id,
                                      date: day.date,
                                      slot: null,
                                    });
                                  }}
                                >
                                  <span className="small fw-bold">
                                    {prefixLabel}
                                  </span>
                                  <span className="small">{day.label}</span>
                                  <span
                                    className={`badge rounded-pill mt-1 ${
                                      isActiveDay
                                        ? "cf-day-chip-badge-active"
                                        : "cf-day-chip-badge"
                                    }`}
                                  >
                                    {daySlotsCount > 0
                                      ? `${daySlotsCount} ${ar.doctorDetail.slotsCountSuffix}`
                                      : ar.doctorDetail.noDaySlots}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {totalAvailableSlots === 0 ? (
                          <EmptyState
                            title={ar.doctorDetail.noSlotsHorizonTitle}
                            description={ar.doctorDetail.noSlotsHorizonBody}
                          />
                        ) : activeDaySlots.length === 0 ? (
                          <EmptyState
                            title={ar.doctorDetail.noSlotsInDayTitle}
                            description={ar.doctorDetail.noSlotsInDayBody}
                          />
                        ) : (
                          <div>
                            <div className="fw-semibold mb-2">
                              {ar.doctorDetail.chooseTimeLabel}
                            </div>
                            <div className="cf-chip-group">
                              {activeDaySlots.map((slot) => {
                                const isChosen = selectedSlot === slot.startsAt;
                                return (
                                  <button
                                    key={slot.startsAt}
                                    type="button"
                                    aria-pressed={isChosen}
                                    className={`cf-time-chip cf-ltr-inline ${
                                      isChosen ? "cf-time-chip-active" : ""
                                    }`.trim()}
                                    onClick={() => {
                                      setSlotTakenMessage(null);
                                      setSelection({
                                        doctorId: id,
                                        date: activeDate,
                                        slot: slot.startsAt,
                                      });
                                    }}
                                  >
                                    {formatCairoSlotTime(slot.startsAt)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </Card>

                  <BookingFormSection
                    doctor={doctor}
                    selectedSlot={selectedSlot}
                    slotTakenMessage={slotTakenMessage}
                    onSlotTaken={(message) => {
                      setSlotTakenMessage(message);
                      setSelection({
                        doctorId: id,
                        date: activeDate,
                        slot: null,
                      });
                      slotsQuery.retry();
                    }}
                    onClearSlotTaken={() => setSlotTakenMessage(null)}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </Layout>
  );
}
