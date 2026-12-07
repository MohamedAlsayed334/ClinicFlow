import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isApiError, isNetworkError } from "../api";
import { Alert, Button, Card, FormField } from "../components/ui";
import { ar } from "../content/ar";
import { useAuth } from "../hooks/useAuth";
import { readPatientRedirectTarget } from "../utils/authRedirect";
import {
  isValidEmail,
  isValidName,
  isValidPassword,
  normalizeEmail,
  normalizeName,
} from "../utils/validation";

interface RegisterFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = readPatientRedirectTarget(location.state);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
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
    const nextErrors: RegisterFieldErrors = {};
    if (!isValidName(name)) {
      nextErrors.name = ar.validation.invalidName;
    }
    if (!isValidEmail(email)) {
      nextErrors.email = ar.validation.invalidEmail;
    }
    if (!isValidPassword(password)) {
      nextErrors.password = ar.validation.invalidPassword;
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = ar.auth.confirmPasswordMismatch;
    }

    setFieldErrors(nextErrors);
    setSubmitError(null);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);

    try {
      await register({
        name: normalizeName(name),
        email: normalizeEmail(email),
        password,
      });
    } catch (error) {
      if (isApiError(error)) {
        setSubmitIsNetworkError(isNetworkError(error));
        if (error.code === "EMAIL_TAKEN") {
          setFieldErrors((prev) => ({
            ...prev,
            email: ar.auth.emailTaken,
          }));
        } else if (error.code === "RATE_LIMITED") {
          setSubmitError(ar.auth.rateLimited);
        } else if (error.code === "VALIDATION_ERROR" && error.fields) {
          const serverErrors: RegisterFieldErrors = {
            name: error.fields.name,
            email: error.fields.email,
            password: error.fields.password,
          };
          setFieldErrors(serverErrors);
          if (
            !serverErrors.name &&
            !serverErrors.email &&
            !serverErrors.password
          ) {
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
          <h1 className="h3 fw-bold mb-2">{ar.auth.registerTitle}</h1>
          <p className="text-body-secondary mb-0">{ar.auth.registerSubtitle}</p>
        </div>

        <Card padding="lg">
          {submitError ? (
            <Alert
              variant="danger"
              title={ar.auth.registerErrorTitle}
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
              id="register-name"
              label={ar.auth.nameLabel}
              error={fieldErrors.name}
              required
            >
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                className={`form-control ${fieldErrors.name ? "is-invalid" : ""}`}
                placeholder={ar.auth.namePlaceholder}
                value={name}
                aria-invalid={Boolean(fieldErrors.name)}
                onChange={(event) => {
                  setName(event.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      name: undefined,
                    }));
                  }
                }}
              />
            </FormField>

            <FormField
              id="register-email"
              label={ar.auth.emailLabel}
              error={fieldErrors.email}
              required
            >
              <input
                id="register-email"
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
              id="register-password"
              label={ar.auth.passwordLabel}
              error={fieldErrors.password}
              required
            >
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                className={`form-control ${fieldErrors.password ? "is-invalid" : ""}`}
                placeholder={ar.auth.newPasswordPlaceholder}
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

            <FormField
              id="register-confirm-password"
              label={ar.auth.confirmPasswordLabel}
              error={fieldErrors.confirmPassword}
              required
            >
              <input
                id="register-confirm-password"
                type="password"
                autoComplete="new-password"
                className={`form-control ${fieldErrors.confirmPassword ? "is-invalid" : ""}`}
                placeholder={ar.auth.confirmPasswordPlaceholder}
                value={confirmPassword}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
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
              {submitting ? ar.auth.registering : ar.auth.registerButton}
            </Button>
          </form>
        </Card>

        <p className="text-center small text-body-secondary mt-4 mb-0">
          {ar.auth.haveAccount}{" "}
          <Link to="/login" state={location.state}>
            {ar.auth.goToLogin}
          </Link>
        </p>
      </div>
    </div>
  );
}
