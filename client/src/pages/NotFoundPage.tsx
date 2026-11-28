import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { Layout } from "../components/Layout";
import { ar } from "../content/ar";

export default function NotFoundPage() {
  return (
    <Layout>
      <section className="py-5">
        <div className="container">
          <EmptyState
            title={ar.routes.notFoundTitle}
            description={ar.routes.notFoundBody}
            action={
              <Link to="/" className="btn cf-btn-primary">
                {ar.common.backToHome}
              </Link>
            }
          />
        </div>
      </section>
    </Layout>
  );
}
