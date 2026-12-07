import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  fetchDoctors,
  fetchMetadata,
  isApiError,
  isUnauthorizedError,
} from "../api";
import type {
  DoctorListItem,
  DoctorSort,
  MetadataResponse,
} from "../api/types";
import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FormField,
  Pagination,
  Spinner,
} from "../components/ui";
import { ar } from "../content/ar";
import { formatCairoDateTime } from "../utils/dateTime";

const PAGE_SIZE = 10;

const FEE_OPTIONS = [
  { value: "", label: ar.doctors.anyFee },
  { value: "250", label: ar.doctors.upTo250 },
  { value: "350", label: ar.doctors.upTo350 },
  { value: "500", label: ar.doctors.upTo500 },
] as const;

const RATING_OPTIONS = [
  { value: "", label: ar.doctors.anyRating },
  { value: "4", label: ar.doctors.rating4Plus },
  { value: "4.5", label: ar.doctors.rating45Plus },
] as const;

const SORT_OPTIONS: ReadonlyArray<{ value: DoctorSort; label: string }> = [
  { value: "earliest", label: ar.doctors.sortOptions.earliest },
  { value: "rating", label: ar.doctors.sortOptions.rating },
  { value: "fee", label: ar.doctors.sortOptions.fee },
];

function parseSort(raw: string | null): DoctorSort {
  if (raw === "rating" || raw === "fee" || raw === "earliest") {
    return raw;
  }
  return "earliest";
}

function parsePositiveNumber(raw: string | null): number | undefined {
  if (!raw || raw.trim().length === 0) {
    return undefined;
  }
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function parseMinRating(raw: string | null): number | undefined {
  if (!raw || raw.trim().length === 0) {
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return undefined;
  }
  return Math.min(5, Math.max(0, num));
}

function parsePage(raw: string | null): number {
  if (!raw) {
    return 1;
  }
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) && num >= 1 ? num : 1;
}

export default function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const specialtyId = searchParams.get("specialtyId") ?? "";
  const areaId = searchParams.get("areaId") ?? "";
  const minRating = parseMinRating(searchParams.get("minRating"));
  const maxFee = parsePositiveNumber(searchParams.get("maxFee"));
  const sort = parseSort(searchParams.get("sort"));
  const page = parsePage(searchParams.get("page"));

  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);
  const [items, setItems] = useState<DoctorListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCanRetry, setErrorCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataCanRetry, setMetadataCanRetry] = useState(true);
  const [metadataReloadKey, setMetadataReloadKey] = useState(0);

  const requestKey = [
    specialtyId,
    areaId,
    minRating,
    maxFee,
    sort,
    page,
    reloadKey,
  ].join("|");
  const loading = loadedKey !== requestKey;

  const retryLoadDoctors = useCallback(() => {
    setError(null);
    setErrorCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  const retryLoadMetadata = useCallback(() => {
    setMetadataError(null);
    setMetadataCanRetry(true);
    setMetadataReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadMeta() {
      try {
        const data = await fetchMetadata();
        if (active) {
          setMetadata(data);
          setMetadataError(null);
        }
      } catch (err) {
        if (active) {
          setMetadata(null);
          setMetadataError(
            isApiError(err) ? err.message : ar.doctors.metadataError,
          );
          setMetadataCanRetry(!isUnauthorizedError(err));
        }
      }
    }
    void loadMeta();
    return () => {
      active = false;
    };
  }, [metadataReloadKey]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const response = await fetchDoctors({
          specialtyId: specialtyId || undefined,
          areaId: areaId || undefined,
          minRating,
          maxFee,
          sort,
          page,
          pageSize: PAGE_SIZE,
        });
        if (active) {
          setItems(response.items);
          setTotal(response.total);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(isApiError(err) ? err.message : ar.errors.generic);
          setErrorCanRetry(!isUnauthorizedError(err));
        }
      } finally {
        if (active) {
          setLoadedKey(requestKey);
        }
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [
    specialtyId,
    areaId,
    minRating,
    maxFee,
    sort,
    page,
    reloadKey,
    requestKey,
  ]);

  function updateQuery(
    updates: Record<string, string | number | undefined>,
    resetPage = true,
  ) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === "") {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    if (resetPage) {
      next.delete("page");
    }
    if (next.toString() === searchParams.toString()) {
      return;
    }
    setSearchParams(next);
  }

  function clearAllFilters() {
    const next = new URLSearchParams();
    if (sort !== "earliest") {
      next.set("sort", sort);
    }
    if (next.toString() === searchParams.toString()) {
      return;
    }
    setSearchParams(next);
  }

  const selectedSpecialtyName = useMemo(() => {
    if (!specialtyId || !metadata) {
      return undefined;
    }
    return metadata.specialties.find((s) => s.id === specialtyId)?.nameAr;
  }, [specialtyId, metadata]);

  const selectedAreaName = useMemo(() => {
    if (!areaId || !metadata) {
      return undefined;
    }
    return metadata.areas.find((a) => a.id === areaId)?.nameAr;
  }, [areaId, metadata]);

  const headingText = useMemo(() => {
    if (selectedSpecialtyName && selectedAreaName) {
      return `${ar.doctors.specialtyPrefix} ${selectedSpecialtyName} ${ar.doctors.inConnector} ${selectedAreaName}`;
    }
    if (selectedSpecialtyName) {
      return `${ar.doctors.specialtyPrefix} ${selectedSpecialtyName}`;
    }
    if (selectedAreaName) {
      return `${ar.doctors.inAreaPrefix} ${selectedAreaName}`;
    }
    return ar.doctors.defaultTitle;
  }, [selectedSpecialtyName, selectedAreaName]);

  const hasActiveFilters = Boolean(
    specialtyId || areaId || minRating !== undefined || maxFee !== undefined,
  );

  return (
    <div className="container py-4 py-md-5">
      <div className="mb-4">
        <h1 className="h2 fw-bold mb-1">{headingText}</h1>
        {!loading && !error ? (
          <p className="text-body-secondary mb-3">
            {ar.doctors.resultsCountPrefix} {total}{" "}
            {ar.doctors.resultsCountSuffix}
          </p>
        ) : null}

        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="small fw-semibold text-body-secondary me-1">
            {ar.doctors.sortLabel}:
          </span>
          {SORT_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              selected={sort === option.value}
              onClick={() =>
                updateQuery({
                  sort: option.value === "earliest" ? undefined : option.value,
                })
              }
            >
              {option.label}
            </Chip>
          ))}
        </div>

        {hasActiveFilters ? (
          <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
            {selectedSpecialtyName ? (
              <Chip
                selected
                onClick={() => updateQuery({ specialtyId: undefined })}
              >
                {ar.doctors.activeSpecialtyPrefix} {selectedSpecialtyName} ×
              </Chip>
            ) : null}
            {selectedAreaName ? (
              <Chip selected onClick={() => updateQuery({ areaId: undefined })}>
                {ar.doctors.activeAreaPrefix} {selectedAreaName} ×
              </Chip>
            ) : null}
            {maxFee !== undefined ? (
              <Chip selected onClick={() => updateQuery({ maxFee: undefined })}>
                {ar.doctors.activeFeePrefix} {maxFee} {ar.doctors.currency} ×
              </Chip>
            ) : null}
            {minRating !== undefined ? (
              <Chip
                selected
                onClick={() => updateQuery({ minRating: undefined })}
              >
                {minRating >= 4.5
                  ? ar.doctors.activeRating45
                  : ar.doctors.activeRating4}{" "}
                ×
              </Chip>
            ) : null}
            <Button variant="ghost" size="sm" onClick={clearAllFilters}>
              {ar.doctors.clearFilters}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="row g-4 align-items-start">
        <aside className="col-12 col-lg-3">
          <Card padding="lg" className="cf-filters-card">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h2 className="h5 fw-bold mb-0">{ar.doctors.filtersTitle}</h2>
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none"
                  onClick={clearAllFilters}
                >
                  {ar.doctors.clearFilters}
                </button>
              ) : null}
            </div>

            <div className="d-flex flex-column gap-3">
              {metadataError ? (
                <ErrorState
                  title={ar.doctors.metadataError}
                  message={metadataError}
                  onRetry={metadataCanRetry ? retryLoadMetadata : undefined}
                />
              ) : (
                <>
                  <FormField
                    id="filter-specialty"
                    label={ar.doctors.specialtyFilterLabel}
                  >
                    <select
                      id="filter-specialty"
                      className="form-select"
                      value={specialtyId}
                      onChange={(event) =>
                        updateQuery({
                          specialtyId: event.target.value || undefined,
                        })
                      }
                    >
                      <option value="">{ar.home.specialtyPlaceholder}</option>
                      {metadata?.specialties.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nameAr}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    id="filter-area"
                    label={ar.doctors.areaFilterLabel}
                  >
                    <select
                      id="filter-area"
                      className="form-select"
                      value={areaId}
                      onChange={(event) =>
                        updateQuery({ areaId: event.target.value || undefined })
                      }
                    >
                      <option value="">{ar.home.areaPlaceholder}</option>
                      {metadata?.areas.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nameAr}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </>
              )}

              <div>
                <p className="cf-form-label mb-2">
                  {ar.doctors.feeFilterLabel}
                </p>
                <div className="d-flex flex-wrap gap-2">
                  {FEE_OPTIONS.map((option) => {
                    const currentFee =
                      maxFee !== undefined ? String(maxFee) : "";
                    return (
                      <Chip
                        key={option.label}
                        selected={currentFee === option.value}
                        onClick={() =>
                          updateQuery({ maxFee: option.value || undefined })
                        }
                      >
                        {option.label}
                      </Chip>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="cf-form-label mb-2">
                  {ar.doctors.ratingFilterLabel}
                </p>
                <div className="d-flex flex-wrap gap-2">
                  {RATING_OPTIONS.map((option) => {
                    const currentRating =
                      minRating !== undefined ? String(minRating) : "";
                    return (
                      <Chip
                        key={option.label}
                        selected={currentRating === option.value}
                        onClick={() =>
                          updateQuery({ minRating: option.value || undefined })
                        }
                      >
                        {option.label}
                      </Chip>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        </aside>

        <section className="col-12 col-lg-9">
          {loading ? (
            <Card padding="lg" className="text-center py-5">
              <Spinner />
            </Card>
          ) : error ? (
            <ErrorState
              message={error}
              onRetry={errorCanRetry ? retryLoadDoctors : undefined}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title={ar.doctors.emptyTitle}
              description={ar.doctors.emptyDescription}
              action={
                hasActiveFilters ? (
                  <Button variant="primary" onClick={clearAllFilters}>
                    {ar.doctors.clearFilters}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="d-flex flex-column gap-3">
              {items.map((doctor) => {
                const nextSlotText = doctor.nextAvailableSlot
                  ? formatCairoDateTime(doctor.nextAvailableSlot)
                  : null;

                return (
                  <Card key={doctor.id} padding="lg">
                    <div className="d-flex flex-column flex-md-row align-items-start justify-content-between gap-3">
                      <div className="d-flex align-items-start gap-3 flex-grow-1">
                        <Avatar name={doctor.nameAr} size="lg" />
                        <div className="min-w-0">
                          <h2 className="h5 fw-bold mb-1">{doctor.nameAr}</h2>
                          <p className="text-body-secondary small mb-2">
                            {doctor.titleAr} · {ar.doctors.experiencePrefix}{" "}
                            {doctor.yearsOfExperience} {ar.doctors.yearsSuffix}
                          </p>
                          <p className="cf-rating-line small mb-2">
                            <span className="cf-star" aria-hidden="true">
                              ★
                            </span>{" "}
                            <span className="fw-bold">{doctor.rating}</span> ·{" "}
                            <span>
                              {doctor.reviewCount} {ar.doctors.reviewWord}
                            </span>
                          </p>
                          <p className="text-body-secondary small mb-2">
                            {doctor.clinicName} · {doctor.area.nameAr} ·{" "}
                            {doctor.workingHoursLabel}
                          </p>
                          <div className="d-flex flex-wrap align-items-center gap-3">
                            <span className="fw-bold text-dark">
                              {ar.doctors.feePrefix} {doctor.consultationFee}{" "}
                              {ar.doctors.currency}
                            </span>
                            <span className="small text-primary fw-semibold">
                              {nextSlotText
                                ? `${ar.doctors.nextSlotPrefix} ${nextSlotText}`
                                : ar.doctors.noSlotsSoon}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="align-self-stretch align-self-md-center">
                        <Link
                          to={`/doctors/${doctor.id}`}
                          className="cf-btn cf-btn--primary w-100"
                        >
                          {ar.doctors.chooseSlot}
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })}

              <div className="pt-2">
                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={total}
                  onPageChange={(nextPage) =>
                    updateQuery({ page: nextPage }, false)
                  }
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
