import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchDoctors, fetchMetadata } from "../api/publicApi";
import type { DoctorSort, ListDoctorsParams } from "../api/types";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { DoctorCard } from "../components/DoctorCard";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { CloseIcon, FilterIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { Pagination } from "../components/Pagination";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";

const SORT_OPTIONS: readonly DoctorSort[] = ["earliest", "rating", "fee"];

function parseSortParam(raw: string | null): DoctorSort {
  if (raw === "rating" || raw === "fee" || raw === "earliest") {
    return raw;
  }
  return "earliest";
}

function parsePositiveNumber(raw: string | null): number | undefined {
  if (!raw) {
    return undefined;
  }
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function formatResultsCount(total: number): string {
  if (total === 0) {
    return ar.doctors.zeroCount;
  }
  if (total === 1) {
    return ar.doctors.singleCount;
  }
  return `${ar.doctors.countPrefix} ${total} ${ar.doctors.countSuffix}`;
}

export default function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const specialtyId = searchParams.get("specialtyId") ?? "";
  const areaId = searchParams.get("areaId") ?? "";
  const minRatingRaw = searchParams.get("minRating") ?? "";
  const maxFeeRaw = searchParams.get("maxFee") ?? "";
  const sort = parseSortParam(searchParams.get("sort"));
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;

  const queryParams = useMemo<ListDoctorsParams>(
    () => ({
      specialtyId: specialtyId || undefined,
      areaId: areaId || undefined,
      minRating: parsePositiveNumber(minRatingRaw),
      maxFee: parsePositiveNumber(maxFeeRaw),
      sort,
      page,
      pageSize: 10,
    }),
    [specialtyId, areaId, minRatingRaw, maxFeeRaw, sort, page],
  );

  const loadMetadata = useCallback(() => fetchMetadata(), []);
  const metadataQuery = useAsyncQuery("doctors-metadata", loadMetadata);

  const loadDoctors = useCallback(
    () => fetchDoctors(queryParams),
    [queryParams],
  );
  const doctorsQuery = useAsyncQuery(JSON.stringify(queryParams), loadDoctors);

  function updateQuery(
    updates: Record<string, string | undefined>,
    resetPage = true,
  ) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value && value.trim().length > 0) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    }
    if (resetPage) {
      next.delete("page");
    }
    setSearchParams(next);
  }

  function clearAllFilters() {
    setSearchParams(new URLSearchParams());
  }

  const metadata = metadataQuery.data ?? { specialties: [], areas: [] };
  const results = doctorsQuery.data;

  const specialtyName =
    metadata.specialties.find((s) => s.id === specialtyId)?.nameAr ??
    ar.doctors.specialtyFilter;
  const areaName =
    metadata.areas.find((a) => a.id === areaId)?.nameAr ??
    ar.doctors.areaFilter;

  const activeFilters: { key: string; label: string }[] = [];
  if (specialtyId) {
    activeFilters.push({ key: "specialtyId", label: specialtyName });
  }
  if (areaId) {
    activeFilters.push({ key: "areaId", label: areaName });
  }
  if (queryParams.minRating !== undefined) {
    activeFilters.push({
      key: "minRating",
      label: `${ar.doctors.minRatingFilter}: ${queryParams.minRating}+`,
    });
  }
  if (queryParams.maxFee !== undefined) {
    activeFilters.push({
      key: "maxFee",
      label: `${ar.doctors.maxFeeFilter}: ${queryParams.maxFee} ${ar.common.currency}`,
    });
  }

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
            <div>
              <h1 className="h2 fw-bold mb-1">{ar.doctors.pageTitle}</h1>
              <p className="text-secondary mb-0">{ar.doctors.pageSubtitle}</p>
            </div>
            <Button
              variant="outline"
              className="d-lg-none"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((prev) => !prev)}
            >
              <FilterIcon size={18} />
              <span>{ar.doctors.toggleFilters}</span>
              {activeFilters.length > 0 && (
                <span className="badge rounded-pill bg-primary text-white">
                  {activeFilters.length}
                </span>
              )}
            </Button>
          </div>

          <div className="row g-4 align-items-start">
            <aside
              className={`col-12 col-lg-3 cf-sticky-sidebar ${
                filtersOpen ? "d-block" : "d-none d-lg-block"
              }`}
            >
              <Card>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                  <h2 className="h5 fw-bold mb-0 text-nowrap">
                    {ar.doctors.filtersTitle}
                  </h2>
                  {activeFilters.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm text-decoration-none px-1 cf-touch-target text-nowrap"
                      onClick={clearAllFilters}
                    >
                      {ar.common.resetFilters}
                    </button>
                  )}
                </div>

                {metadataQuery.error && (
                  <Alert variant="warning" className="mb-3 small">
                    <div className="mb-2">{ar.home.metadataErrorTitle}</div>
                    <Button
                      variant="outline"
                      className="btn-sm"
                      onClick={metadataQuery.retry}
                    >
                      {ar.common.retry}
                    </Button>
                  </Alert>
                )}

                <div className="mb-3">
                  <label
                    htmlFor="filter-specialty"
                    className="form-label fw-semibold small"
                  >
                    {ar.doctors.specialtyFilter}
                  </label>
                  <select
                    id="filter-specialty"
                    className="form-select cf-form-control"
                    disabled={metadataQuery.loading}
                    value={specialtyId}
                    onChange={(e) =>
                      updateQuery({ specialtyId: e.target.value })
                    }
                  >
                    <option value="">
                      {metadataQuery.loading
                        ? ar.common.loading
                        : ar.home.allSpecialties}
                    </option>
                    {metadata.specialties.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label
                    htmlFor="filter-area"
                    className="form-label fw-semibold small"
                  >
                    {ar.doctors.areaFilter}
                  </label>
                  <select
                    id="filter-area"
                    className="form-select cf-form-control"
                    disabled={metadataQuery.loading}
                    value={areaId}
                    onChange={(e) => updateQuery({ areaId: e.target.value })}
                  >
                    <option value="">
                      {metadataQuery.loading
                        ? ar.common.loading
                        : ar.home.allAreas}
                    </option>
                    {metadata.areas.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label
                    htmlFor="filter-rating"
                    className="form-label fw-semibold small"
                  >
                    {ar.doctors.minRatingFilter}
                  </label>
                  <select
                    id="filter-rating"
                    className="form-select cf-form-control"
                    value={minRatingRaw}
                    onChange={(e) => updateQuery({ minRating: e.target.value })}
                  >
                    <option value="">{ar.doctors.allRatings}</option>
                    <option value="4">{ar.doctors.ratingFourPlus}</option>
                    <option value="4.5">{ar.doctors.ratingFourHalfPlus}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="filter-fee"
                    className="form-label fw-semibold small"
                  >
                    {ar.doctors.maxFeeFilter}
                  </label>
                  <select
                    id="filter-fee"
                    className="form-select cf-form-control"
                    value={maxFeeRaw}
                    onChange={(e) => updateQuery({ maxFee: e.target.value })}
                  >
                    <option value="">{ar.doctors.anyFee}</option>
                    <option value="250">{ar.doctors.feeUpTo250}</option>
                    <option value="350">{ar.doctors.feeUpTo350}</option>
                    <option value="500">{ar.doctors.feeUpTo500}</option>
                  </select>
                </div>
              </Card>
            </aside>

            <div className="col-12 col-lg-9">
              <Card className="mb-3">
                <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
                  <div className="fw-bold">
                    {results
                      ? formatResultsCount(results.total)
                      : ar.common.loading}
                  </div>

                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="small text-secondary fw-semibold">
                      {ar.doctors.sortLabel}
                    </span>
                    <div className="cf-chip-group">
                      {SORT_OPTIONS.map((option) => (
                        <Chip
                          key={option}
                          active={sort === option}
                          onClick={() => updateQuery({ sort: option })}
                        >
                          {ar.doctors.sortOptions[option]}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </div>

                {activeFilters.length > 0 && (
                  <div className="cf-chip-group mt-3 pt-3 border-top">
                    {activeFilters.map((filter) => (
                      <Chip
                        key={filter.key}
                        active={true}
                        aria-label={`${ar.common.removeFilter}: ${filter.label}`}
                        onClick={() => updateQuery({ [filter.key]: undefined })}
                      >
                        <span>{filter.label}</span>
                        <CloseIcon size={14} />
                      </Chip>
                    ))}
                  </div>
                )}
              </Card>

              {doctorsQuery.loading ? (
                <Spinner />
              ) : doctorsQuery.error ? (
                <ErrorState
                  title={ar.doctors.errorTitle}
                  message={doctorsQuery.error.message}
                  onRetry={doctorsQuery.retry}
                />
              ) : !results || results.items.length === 0 ? (
                <EmptyState
                  title={ar.doctors.emptyTitle}
                  description={ar.doctors.emptyBody}
                  action={
                    <Button variant="primary" onClick={clearAllFilters}>
                      {ar.common.resetFilters}
                    </Button>
                  }
                />
              ) : (
                <>
                  <div className="row g-3">
                    {results.items.map((doctor) => (
                      <div key={doctor.id} className="col-12 col-md-6">
                        <DoctorCard doctor={doctor} />
                      </div>
                    ))}
                  </div>

                  <Pagination
                    page={results.page}
                    total={results.total}
                    pageSize={results.pageSize}
                    onPageChange={(nextPage) =>
                      updateQuery({ page: String(nextPage) }, false)
                    }
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
