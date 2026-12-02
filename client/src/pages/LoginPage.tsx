import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { getPostAuthRedirectPath } from "../api/authApi";
import { AuthFormCard, PasswordField } from "../components/AuthFormCard";
import { Button } from "../components/Button";
import { FormField } from "../components/FormField";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { isValidEmail, normalizeEmail } from "../utils/validation";

interface LoginErrors {
  email?: string;
  password?: string;
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: unknown } | null)?.from;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(getPostAuthRedirectPath(user.role, from), { replace: true });
    }
  }, [user, navigate, from]);

  const validate = (): LoginErrors => {
    const errors: LoginErrors = {};
    if (!isValidEmail(email)) {
      errors.email = ar.auth.invalidEmail;
    }
    if (!password) {
      errors.password = ar.auth.passwordRequired;
    }
    return errors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(null);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const authenticatedUser = await login({
        email: normalizeEmail(email),
        password,
      });
      navigate(getPostAuthRedirectPath(authenticatedUser.role, from), {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields) {
          setFieldErrors({
            email: err.fields.email,
            password: err.fields.password,
          });
        }
        setFormError(err.message);
      } else {
        setFormError(ar.common.unexpectedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormCard
      title={ar.auth.loginTitle}
      subtitle={ar.auth.loginSubtitle}
      alertTitle={ar.auth.loginErrorTitle}
      formError={formError}
      footer={
        <>
          <span>{`${ar.auth.noAccountPrompt} `}</span>
          <Link
            to="/register"
            state={{ from }}
            className="fw-bold text-primary"
          >
            {ar.auth.createAccountLink}
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={(event) => void handleSubmit(event)}>
        <FormField
          id="login-email"
          label={ar.auth.emailLabel}
          error={fieldErrors.email}
        >
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              type="email"
              className={`form-control cf-form-control ${
                invalid ? "is-invalid" : ""
              }`.trim()}
              value={email}
              placeholder={ar.auth.emailPlaceholder}
              autoComplete="email"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </FormField>

        <PasswordField
          id="login-password"
          label={ar.auth.passwordLabel}
          value={password}
          placeholder={ar.auth.passwordPlaceholder}
          autoComplete="current-password"
          error={fieldErrors.password}
          onChange={setPassword}
        />

        <Button type="submit" className="w-100" loading={submitting}>
          {submitting ? ar.auth.loginSubmitting : ar.auth.loginButton}
        </Button>
      </form>
    </AuthFormCard>
  );
}
