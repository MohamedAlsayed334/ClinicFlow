import { useState, type ReactNode } from "react";
import { Alert } from "./Alert";
import { Card } from "./Card";
import { FormField } from "./FormField";
import { Layout } from "./Layout";
import { MedicalLogoSvg } from "./Icons";
import { ar } from "../content/ar";

interface AuthFormCardProps {
  title: string;
  subtitle: string;
  alertTitle: string;
  formError: string | null;
  footer: ReactNode;
  children: ReactNode;
}

export function AuthFormCard({
  title,
  subtitle,
  alertTitle,
  formError,
  footer,
  children,
}: AuthFormCardProps) {
  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-12 col-sm-10 col-md-8 col-lg-5">
              <Card className="p-4 p-md-4">
                <div className="text-center mb-4">
                  <div className="d-inline-flex mb-2">
                    <MedicalLogoSvg size={44} />
                  </div>
                  <h1 className="h3 fw-bold mb-1">{title}</h1>
                  <p className="text-secondary small mb-0">{subtitle}</p>
                </div>

                {formError && (
                  <Alert variant="danger" title={alertTitle} className="mb-3">
                    {formError}
                  </Alert>
                )}

                {children}

                <div className="border-top mt-4 pt-3 text-center small text-secondary">
                  {footer}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  autoComplete: string;
  hint?: string;
  error?: string;
  onChange: (value: string) => void;
}

export function PasswordField({
  id,
  label,
  value,
  placeholder,
  autoComplete,
  hint,
  error,
  onChange,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      {({ id: fieldId, describedBy, invalid }) => (
        <div className="input-group">
          <input
            id={fieldId}
            type={visible ? "text" : "password"}
            className={`form-control cf-form-control ${
              invalid ? "is-invalid" : ""
            }`.trim()}
            value={value}
            placeholder={placeholder}
            autoComplete={autoComplete}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.target.value)}
          />
          <button
            type="button"
            className="btn cf-btn-outline"
            onClick={() => setVisible((prev) => !prev)}
          >
            {visible ? ar.auth.hidePassword : ar.auth.showPassword}
          </button>
        </div>
      )}
    </FormField>
  );
}
