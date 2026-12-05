import { Link } from "react-router-dom";
import { ar } from "../../content/ar";
import { Card } from "../ui";

export interface PlaceholderViewProps {
  title: string;
  description: string;
}

export function PlaceholderView({ title, description }: PlaceholderViewProps) {
  return (
    <div className="container">
      <Card padding="lg" className="mx-auto" style={{ maxWidth: "42rem" }}>
        <div className="d-flex flex-column align-items-start gap-3">
          <span className="cf-placeholder-badge">
            {ar.pages.placeholderBadge}
          </span>
          <h1 className="h3 fw-bold mb-0">{title}</h1>
          <p className="text-body-secondary mb-0">{description}</p>
          <p className="small text-body-secondary mb-0">
            {ar.pages.placeholderNote}
          </p>
          <Link to="/" className="cf-btn cf-btn--secondary">
            {ar.common.backHome}
          </Link>
        </div>
      </Card>
    </div>
  );
}
