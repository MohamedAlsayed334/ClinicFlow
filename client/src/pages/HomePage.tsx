import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  fetchDoctors,
  fetchMetadata,
  isApiError,
  isUnauthorizedError,
} from "../api";
import type { DoctorListItem, MetadataResponse } from "../api/types";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FormField,
  Spinner,
} from "../components/ui";
import { ar } from "../content/ar";

function HeroIllustration() {
  return (
    <div className="cf-hero-visual">
      <svg
        viewBox="0 0 360 240"
        className="cf-hero-svg"
        role="img"
        aria-label={ar.home.heroBadge}
      >
        <rect x="12" y="16" width="336" height="208" rx="24" fill="#DFF2F0" />
        <circle cx="84" cy="72" r="28" fill="#CBEAE6" />
        <circle cx="288" cy="176" r="22" fill="#CBEAE6" />

        <rect
          x="52"
          y="42"
          width="172"
          height="148"
          rx="18"
          fill="#FFFFFF"
          stroke="#CBEAE6"
          strokeWidth="2"
        />
        <circle cx="96" cy="84" r="20" fill="#E8F6F4" />
        <circle cx="96" cy="79" r="7" fill="#168C9A" />
        <path
          d="M84 96c2.5-6 21.5-6 24 0"
          stroke="#168C9A"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="128" y="72" width="74" height="10" rx="5" fill="#14324A" />
        <rect x="128" y="90" width="52" height="8" rx="4" fill="#8495A2" />

        <rect x="72" y="120" width="132" height="1" fill="#E2ECEF" />
        <rect x="72" y="134" width="60" height="24" rx="12" fill="#E8F6F4" />
        <rect x="140" y="134" width="64" height="24" rx="12" fill="#168C9A" />
        <path
          d="M90 146h24"
          stroke="#168C9A"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M158 146h28"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <rect
          x="200"
          y="64"
          width="112"
          height="104"
          rx="16"
          fill="#FFFFFF"
          stroke="#CBEAE6"
          strokeWidth="2"
        />
        <path
          d="M224 98c0-10 8-18 18-18s18 8 18 18v16c0 12-8 22-18 22s-18-10-18-22V98z"
          fill="none"
          stroke="#168C9A"
          strokeWidth="3.5"
        />
        <path
          d="M242 136v10c0 8 6 14 14 14h10"
          fill="none"
          stroke="#14324A"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="274" cy="160" r="8" fill="#168C9A" />
        <path
          d="M216 116h16l6-10 8 20 6-10h18"
          fill="none"
          stroke="#D97706"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="cf-hero-caption mb-0">{ar.home.heroBadge}</p>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();

  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataCanRetry, setMetadataCanRetry] = useState(true);
  const [metadataReloadKey, setMetadataReloadKey] = useState(0);

  const [specialtyId, setSpecialtyId] = useState("");
  const [areaId, setAreaId] = useState("");

  const [doctors, setDoctors] = useState<DoctorListItem[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [doctorsCanRetry, setDoctorsCanRetry] = useState(true);
  const [doctorsReloadKey, setDoctorsReloadKey] = useState(0);

  const reloadMetadata = useCallback(() => {
    setMetadataLoading(true);
    setMetadataError(null);
    setMetadataCanRetry(true);
    setMetadataReloadKey((prev) => prev + 1);
  }, []);

  const reloadSuggestedDoctors = useCallback(() => {
    setDoctorsLoading(true);
    setDoctorsError(null);
    setDoctorsCanRetry(true);
    setDoctorsReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await fetchMetadata();
        if (active) {
          setMetadata(data);
          setMetadataError(null);
        }
      } catch (error) {
        if (active) {
          setMetadataError(
            isApiError(error) ? error.message : ar.errors.generic,
          );
          setMetadataCanRetry(!isUnauthorizedError(error));
        }
      } finally {
        if (active) {
          setMetadataLoading(false);
        }
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [metadataReloadKey]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await fetchDoctors({
          sort: "rating",
          page: 1,
          pageSize: 3,
        });
        if (active) {
          setDoctors(data.items);
          setDoctorsError(null);
        }
      } catch (error) {
        if (active) {
          setDoctorsError(
            isApiError(error) ? error.message : ar.errors.generic,
          );
          setDoctorsCanRetry(!isUnauthorizedError(error));
        }
      } finally {
        if (active) {
          setDoctorsLoading(false);
        }
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [doctorsReloadKey]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (specialtyId) {
      params.set("specialtyId", specialtyId);
    }
    if (areaId) {
      params.set("areaId", areaId);
    }
    const query = params.toString();
    navigate(query ? `/doctors?${query}` : "/doctors");
  }

  return (
    <div>
      <section className="cf-hero">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-12 col-lg-7">
              <h1 className="cf-hero-title mb-3">{ar.home.heroTitle}</h1>
              <p className="cf-hero-subtitle mb-4">{ar.home.heroSubtitle}</p>
              <div className="d-flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => navigate("/doctors")}
                >
                  {ar.home.heroPrimaryCta}
                </Button>
                <a
                  href="#how-it-works"
                  className="cf-btn cf-btn--secondary cf-btn--lg"
                >
                  {ar.home.heroSecondaryCta}
                </a>
              </div>
            </div>
            <div className="col-12 col-lg-5">
              <HeroIllustration />
            </div>
          </div>
        </div>
      </section>

      <section className="container cf-home-search-section">
        <Card padding="lg">
          <h2 className="h4 fw-bold mb-3">{ar.home.searchTitle}</h2>
          {metadataError ? (
            <Alert variant="danger" className="mb-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <span>{metadataError}</span>
                {metadataCanRetry ? (
                  <Button variant="outline" size="sm" onClick={reloadMetadata}>
                    {ar.common.retry}
                  </Button>
                ) : null}
              </div>
            </Alert>
          ) : null}
          <form onSubmit={handleSearchSubmit}>
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-5">
                <FormField id="home-specialty" label={ar.home.specialtyLabel}>
                  <div className="cf-select-wrap">
                    <svg
                      className="cf-select-icon"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 3v6a4 4 0 0 0 8 0V3" />
                      <path d="M10 13v2a5 5 0 0 0 10 0v-1" />
                      <circle cx="20" cy="12" r="2" />
                    </svg>
                    <select
                      id="home-specialty"
                      className="form-select"
                      value={specialtyId}
                      disabled={metadataLoading}
                      onChange={(event) => setSpecialtyId(event.target.value)}
                    >
                      <option value="">{ar.home.specialtyPlaceholder}</option>
                      {metadata?.specialties.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                </FormField>
              </div>
              <div className="col-12 col-md-5">
                <FormField id="home-area" label={ar.home.areaLabel}>
                  <div className="cf-select-wrap">
                    <svg
                      className="cf-select-icon"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
                      <circle cx="12" cy="9.5" r="2.5" />
                    </svg>
                    <select
                      id="home-area"
                      className="form-select"
                      value={areaId}
                      disabled={metadataLoading}
                      onChange={(event) => setAreaId(event.target.value)}
                    >
                      <option value="">{ar.home.areaPlaceholder}</option>
                      {metadata?.areas.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                </FormField>
              </div>
              <div className="col-12 col-md-2">
                <Button type="submit" variant="primary" fullWidth>
                  {ar.home.searchButton}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      </section>

      <section className="container py-4">
        <div className="mb-3">
          <h2 className="h4 fw-bold mb-1">{ar.home.popularTitle}</h2>
          <p className="text-body-secondary mb-0">{ar.home.popularSubtitle}</p>
        </div>
        {metadataLoading ? (
          <Spinner size="sm" />
        ) : (
          <div className="d-flex flex-wrap gap-2">
            {metadata?.specialties.map((item) => (
              <Chip
                key={item.id}
                onClick={() =>
                  navigate(
                    `/doctors?specialtyId=${encodeURIComponent(item.id)}`,
                  )
                }
              >
                {item.nameAr}
              </Chip>
            ))}
          </div>
        )}
      </section>

      <section className="container py-4">
        <div className="mb-3">
          <h2 className="h4 fw-bold mb-1">{ar.home.suggestedTitle}</h2>
          <p className="text-body-secondary mb-0">
            {ar.home.suggestedSubtitle}
          </p>
        </div>

        {doctorsLoading ? (
          <div className="py-4 text-center">
            <Spinner />
          </div>
        ) : doctorsError ? (
          <ErrorState
            message={doctorsError}
            onRetry={doctorsCanRetry ? reloadSuggestedDoctors : undefined}
          />
        ) : doctors.length === 0 ? (
          <EmptyState title={ar.home.suggestedEmpty} />
        ) : (
          <div className="row g-3">
            {doctors.map((doctor) => (
              <div key={doctor.id} className="col-12 col-md-6 col-lg-4">
                <Card
                  padding="lg"
                  className="h-100 d-flex flex-column justify-content-between gap-3"
                >
                  <div className="d-flex align-items-start gap-3">
                    <Avatar name={doctor.nameAr} size="md" />
                    <div className="min-w-0">
                      <h3 className="h5 fw-bold mb-1">{doctor.nameAr}</h3>
                      <p className="text-body-secondary small mb-2">
                        {doctor.titleAr} · {ar.doctors.experiencePrefix}{" "}
                        {doctor.yearsOfExperience} {ar.doctors.yearsSuffix}
                      </p>
                      <p className="cf-rating-line small mb-0">
                        <span className="cf-star" aria-hidden="true">
                          ★
                        </span>{" "}
                        <span className="fw-bold">{doctor.rating}</span> ·{" "}
                        {doctor.area.nameAr} · {ar.doctors.feePrefix}{" "}
                        {doctor.consultationFee} {ar.doctors.currency}
                      </p>
                    </div>
                  </div>
                  <div>
                    <Link
                      to={`/doctors/${doctor.id}`}
                      className="cf-btn cf-btn--primary"
                    >
                      {ar.home.chooseSlot}
                    </Link>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="how-it-works" className="container py-4 pb-5">
        <div className="mb-3">
          <h2 className="h4 fw-bold mb-1">{ar.home.howItWorksTitle}</h2>
          <p className="text-body-secondary mb-0">
            {ar.home.howItWorksSubtitle}
          </p>
        </div>
        <div className="row g-3">
          {ar.home.howSteps.map((step) => (
            <div key={step.title} className="col-12 col-md-4">
              <Card padding="lg" className="h-100">
                <h3 className="h5 fw-bold mb-2">{step.title}</h3>
                <p className="text-body-secondary mb-0">{step.description}</p>
              </Card>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
