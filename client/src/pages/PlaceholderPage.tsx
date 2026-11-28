import { Link } from "react-router-dom";
import { Card } from "../components/Card";
import { Layout } from "../components/Layout";
import { ar } from "../content/ar";

interface PlaceholderPageProps {
  title: string;
}

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <Layout>
      <section className="py-5">
        <div className="container">
          <Card
            className="text-center py-5 mx-auto"
            style={{ maxWidth: "34rem" }}
          >
            <span className="cf-specialty-pill mb-3">
              {ar.common.comingSoonBadge}
            </span>
            <h1 className="h3 fw-bold mb-2">{title}</h1>
            <p className="text-secondary mb-4">
              {ar.common.placeholderDescription}
            </p>
            <div className="d-flex justify-content-center gap-2 flex-wrap">
              <Link to="/" className="btn cf-btn-primary">
                {ar.common.backToHome}
              </Link>
              <Link to="/doctors" className="btn cf-btn-outline">
                {ar.nav.doctors}
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </Layout>
  );
}
