import { type FormEvent, useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchClinic, fetchDoctors, fetchMetadata } from "../api/publicApi";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { DoctorCard } from "../components/DoctorCard";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { HeroIllustration } from "../components/HeroIllustration";
import { SearchIcon, SpecialtyIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";

export default function HomePage() {
  const navigate = useNavigate();
  const [specialtyId, setSpecialtyId] = useState("");

  const loadMetadata = useCallback(() => fetchMetadata(), []);
  const loadSuggested = useCallback(
    () => fetchDoctors({ sort: "earliest", pageSize: 3 }),
    [],
  );

  const loadClinic = useCallback(() => fetchClinic(), []);

  const metadataQuery = useAsyncQuery("home-metadata", loadMetadata);
  const doctorsQuery = useAsyncQuery("home-suggested-doctors", loadSuggested);
  const clinicQuery = useAsyncQuery("home-clinic", loadClinic);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (specialtyId) {
      params.set("specialtyId", specialtyId);
    }
    const query = params.toString();
    navigate(query ? `/doctors?${query}` : "/doctors");
  }

  const metadata = metadataQuery.data;
  const clinicInfo = clinicQuery.data;
  const hasMetadata = metadata !== null && metadata.specialties.length > 0;
  const suggestedDoctors = doctorsQuery.data?.items ?? [];

  return (
    <Layout>
      <section className="cf-hero-section py-4 py-lg-5">
        <div className="container py-2 py-md-3">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-12 col-lg-7">
              <div className="cf-hero-badge mb-3">
                <span>{ar.home.heroBadge}</span>
              </div>
              <h1 className="display-5 fw-bold mb-3">{ar.home.heroTitle}</h1>
              <p
                className="lead text-secondary mb-4"
                style={{ maxWidth: "54ch" }}
              >
                {ar.home.heroSubtitle}
              </p>

              <div className="cf-search-panel p-3 p-md-4">
                {metadataQuery.loading ? (
                  <Spinner />
                ) : metadataQuery.error ? (
                  <ErrorState
                    title={ar.home.metadataErrorTitle}
                    message={metadataQuery.error.message}
                    onRetry={metadataQuery.retry}
                  />
                ) : !hasMetadata ? (
                  <EmptyState
                    title={ar.home.metadataEmptyTitle}
                    description={ar.home.metadataEmptyBody}
                  />
                ) : (
                  <form onSubmit={handleSearchSubmit}>
                    <div className="row g-3 align-items-end">
                      <div className="col-12 col-md-8">
                        <label
                          htmlFor="home-specialty"
                          className="form-label fw-semibold mb-1"
                        >
                          {ar.home.specialtyLabel}
                        </label>
                        <select
                          id="home-specialty"
                          className="form-select cf-form-control"
                          value={specialtyId}
                          onChange={(e) => setSpecialtyId(e.target.value)}
                        >
                          <option value="">{ar.home.allSpecialties}</option>
                          {metadata.specialties.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.nameAr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-12 col-md-4 d-grid">
                        <Button
                          type="submit"
                          variant="primary"
                          className="text-nowrap"
                        >
                          <SearchIcon size={18} />
                          <span>{ar.home.searchButton}</span>
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="mx-auto" style={{ maxWidth: "430px" }}>
                <HeroIllustration />
              </div>
            </div>
          </div>
        </div>
      </section>

      {clinicInfo && (
        <section className="py-3">
          <div className="container">
            <Card>
              <div className="row g-3">
                <div className="col-12 col-md-4">
                  <div className="small text-secondary mb-1">
                    {ar.home.clinicInfoTitle}
                  </div>
                  <div className="fw-bold">{clinicInfo.nameAr}</div>
                  <div className="small text-secondary mt-1">
                    {clinicInfo.hoursLabel}
                  </div>
                </div>
                <div className="col-6 col-md-4">
                  <div className="small text-secondary mb-1">
                    {ar.home.clinicAddressLabel}
                  </div>
                  <div className="fw-semibold">{clinicInfo.addressAr}</div>
                </div>
                <div className="col-6 col-md-4">
                  <div className="small text-secondary mb-1">
                    {ar.home.clinicPhoneLabel}
                  </div>
                  <div className="fw-semibold cf-ltr-inline">
                    {clinicInfo.phone}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>
      )}

      {hasMetadata && metadata.specialties.length > 0 && (
        <section className="py-5">
          <div className="container">
            <div className="mb-4">
              <h2 className="h3 fw-bold mb-1">
                {ar.home.popularSpecialtiesTitle}
              </h2>
              <p className="text-secondary mb-0">
                {ar.home.popularSpecialtiesSubtitle}
              </p>
            </div>
            <div className="row g-3">
              {metadata.specialties.map((spec) => (
                <div key={spec.id} className="col-12 col-sm-6 col-lg-4">
                  <Link
                    to={`/doctors?specialtyId=${encodeURIComponent(spec.id)}`}
                    className="cf-specialty-tile"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <span className="cf-specialty-icon-box">
                        <SpecialtyIcon nameAr={spec.nameAr} />
                      </span>
                      <div>
                        <div className="fw-bold fs-5">{spec.nameAr}</div>
                        <div className="small text-secondary">
                          {ar.home.browseSpecialty}
                        </div>
                      </div>
                    </div>
                    <span className="text-primary fw-bold small">←</span>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-4 py-md-5">
        <div className="container">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
              <h2 className="h3 fw-bold mb-1">
                {ar.home.suggestedDoctorsTitle}
              </h2>
              <p className="text-secondary mb-0">
                {ar.home.suggestedDoctorsSubtitle}
              </p>
            </div>
            <Link to="/doctors" className="btn cf-btn-outline">
              {ar.home.viewAllDoctors}
            </Link>
          </div>

          {doctorsQuery.loading ? (
            <Spinner />
          ) : doctorsQuery.error ? (
            <ErrorState
              title={ar.doctors.errorTitle}
              message={doctorsQuery.error.message}
              onRetry={doctorsQuery.retry}
            />
          ) : suggestedDoctors.length === 0 ? (
            <EmptyState
              title={ar.home.suggestedEmptyTitle}
              description={ar.home.suggestedEmptyBody}
            />
          ) : (
            <div className="row g-3 g-md-4">
              {suggestedDoctors.map((doctor) => (
                <div key={doctor.id} className="col-12 col-md-6 col-xl-4">
                  <DoctorCard doctor={doctor} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="py-4 pb-5">
        <div className="container">
          <h2 className="h3 fw-bold mb-4 text-center">{ar.home.stepsTitle}</h2>
          <div className="row g-3 g-md-4">
            {ar.home.steps.map((step, index) => (
              <div key={step.title} className="col-12 col-md-4">
                <Card className="h-100">
                  <div className="d-flex align-items-start gap-3">
                    <span className="cf-step-badge">{index + 1}</span>
                    <div>
                      <h3 className="h5 fw-bold mb-2">{step.title}</h3>
                      <p className="text-secondary mb-0 small">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  );
}
