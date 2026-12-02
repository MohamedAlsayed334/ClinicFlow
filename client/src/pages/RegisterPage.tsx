import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { getPostAuthRedirectPath } from "../api/authApi";
import { AuthFormCard, PasswordField } from "../components/AuthFormCard";
import { Button } from "../components/Button";
import { FormField } from "../components/FormField";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import {
  isValidEmail,
  isValidName,
  isValidPassword,
  normalizeEmail,
  normalizeName,
} from "../utils/validation";

interface RegisterErrors {
  name?: string;
  email?: string;
  password?: string;
}

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: unknown } | null)?.from;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(getPostAuthRedirectPath(user.role, from), { replace: true });
    }
  }, [user, navigate, from]);

  const validate = (): RegisterErrors => {
    const errors: RegisterErrors = {};
    if (!isValidName(name)) {
      errors.name = ar.auth.invalidName;
    }
    if (!isValidEmail(email)) {
      errors.email = ar.auth.invalidEmail;
    }
    if (!isValidPassword(password)) {
      errors.password = ar.auth.invalidPassword;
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
      const createdUser = await register({
        name: normalizeName(name),
        email: normalizeEmail(email),
        password,
      });
      navigate(getPostAuthRedirectPath(createdUser.role, from), {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields) {
          setFieldErrors({
            name: err.fields.name,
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
      title={ar.auth.registerTitle}
      subtitle={ar.auth.registerSubtitle}
      alertTitle={ar.auth.registerErrorTitle}
      formError={formError}
      footer={
        <>
          <span>{`${ar.auth.hasAccountPrompt} `}</span>
          <Link to="/login" state={{ from }} className="fw-bold text-primary">
            {ar.auth.loginLink}
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={(event) => void handleSubmit(event)}>
        <FormField
          id="register-name"
          label={ar.auth.nameLabel}
          hint={ar.auth.nameHint}
          error={fieldErrors.name}
        >
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              type="text"
              className={`form-control cf-form-control ${
                invalid ? "is-invalid" : ""
              }`.trim()}
              value={name}
              placeholder={ar.auth.namePlaceholder}
              autoComplete="name"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </FormField>

        <FormField
          id="register-email"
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
          id="register-password"
          label={ar.auth.passwordLabel}
          value={password}
          placeholder={ar.auth.passwordPlaceholder}
          autoComplete="new-password"
          hint={ar.auth.passwordHint}
          error={fieldErrors.password}
          onChange={setPassword}
        />

        <Button type="submit" className="w-100" loading={submitting}>
          {submitting ? ar.auth.registerSubmitting : ar.auth.registerButton}
        </Button>
      </form>
    </AuthFormCard>
  );
}
