import { Link } from "react-router-dom";
import { ErrorState } from "../components/ui";
import { ar } from "../content/ar";

export default function NotFoundPage() {
  return (
    <div className="container">
      <ErrorState
        title={ar.errors.notFoundTitle}
        message={ar.errors.notFoundMessage}
        action={
          <Link to="/" className="cf-btn cf-btn--primary">
            {ar.common.backHome}
          </Link>
        }
      />
    </div>
  );
}
