import { ar } from "../content/ar.js";
import { isValidEmail, isValidPassword } from "./validation.js";

export function validateCredentials(
  email: string,
  password: string,
): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!isValidEmail(email)) {
    fields.email = ar.invalidEmail;
  }
  if (!isValidPassword(password)) {
    fields.password = ar.invalidPassword;
  }
  return fields;
}
