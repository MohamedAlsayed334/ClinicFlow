import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isApiError, isNetworkError } from "../api";
import { Alert, Button, Card, FormField } from "../components/ui";
import { ar } from "../content/ar";
import { useAuth } from "../hooks/useAuth";
import { readPatientRedirectTarget } from "../utils/authRedirect";
import {
  isValidEmail,
  isValidPassword,
  normalizeEmail,
} from "../utils/validation";

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = readPatientRedirectTarget(location.state);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitIsNetworkError, setSubmitIsNetworkError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) {
      return;
    }
    const destination =
      user.role === "admin" ? "/admin/doctors" : redirectTarget;
    navigate(destination, { replace: true });
  }, [navigate, redirectTarget, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submit();
  }

  async function submit() {
    setSubmitIsNetworkError(false);
    const nextErrors: LoginFieldErrors = {};
    if (!isValidEmail(email)) {
      nextErrors.email = ar.validation.invalidEmail;
    }
    if (!isValidPassword(password)) {
      nextErrors.password = ar.validation.invalidPassword;
    }

    setFieldErrors(nextErrors);
    setSubmitError(null);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);

    try {
      await login({ email: normalizeEmail(email), password });
    } catch (error) {
      if (isApiError(error)) {
        setSubmitIsNetworkError(isNetworkError(error));
        if (error.code === "INVALID_CREDENTIALS") {
          setSubmitError(ar.auth.invalidCredentials);
        } else if (error.code === "RATE_LIMITED") {
          setSubmitError(ar.auth.rateLimited);
        } else if (error.code === "VALIDATION_ERROR" && error.fields) {
          const serverErrors: LoginFieldErrors = {
            email: error.fields.email,
            password: error.fields.password,
          };
          setFieldErrors(serverErrors);
          if (!serverErrors.email && !serverErrors.password) {
            setSubmitError(error.message);
          }
        } else {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError(ar.errors.generic);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container py-4 py-md-5">
      <div className="cf-auth-wrap">
        <div className="text-center mb-4">
          <h1 className="h3 fw-bold mb-2">{ar.auth.loginTitle}</h1>
          <p className="text-body-secondary mb-0">{ar.auth.loginSubtitle}</p>
        </div>

        <Card padding="lg">
          {submitError ? (
            <Alert
              variant="danger"
              title={ar.auth.loginErrorTitle}
              className="mb-3"
              onClose={() => setSubmitError(null)}
              onRetry={submitIsNetworkError ? () => void submit() : undefined}
            >
              {submitError}
            </Alert>
          ) : null}

          <form
            className="d-flex flex-column gap-3"
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
          >
            <FormField
              id="login-email"
              label={ar.auth.emailLabel}
              error={fieldErrors.email}
              required
            >
              <input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className={`form-control ${fieldErrors.email ? "is-invalid" : ""}`}
                placeholder={ar.auth.emailPlaceholder}
                value={email}
                aria-invalid={Boolean(fieldErrors.email)}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      email: undefined,
                    }));
                  }
                }}
              />
            </FormField>

            <FormField
              id="login-password"
              label={ar.auth.passwordLabel}
              error={fieldErrors.password}
              required
            >
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className={`form-control ${fieldErrors.password ? "is-invalid" : ""}`}
                placeholder={ar.auth.passwordPlaceholder}
                value={password}
                aria-invalid={Boolean(fieldErrors.password)}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }
                }}
              />
            </FormField>

            <Button
              type="submit"
              fullWidth
              loading={submitting}
              className="mt-1"
            >
              {submitting ? ar.auth.loggingIn : ar.auth.loginButton}
            </Button>
          </form>
        </Card>

        <p className="text-center small text-body-secondary mt-4 mb-0">
          {ar.auth.noAccount}{" "}
          <Link to="/register" state={location.state}>
            {ar.auth.createAccount}
          </Link>
        </p>
      </div>
    </div>
  );
}
