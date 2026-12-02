import { createContext, useContext } from "react";
import { loginUser, logoutUser, registerPatient } from "../api/authApi";
import type {
  AuthUser,
  LoginPayload,
  RegisterPatientPayload,
} from "../api/types";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPatientPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const FALLBACK_AUTH_CONTEXT: AuthContextValue = {
  user: null,
  loading: false,
  login: loginUser,
  register: registerPatient,
  logout: logoutUser,
  setUser: () => undefined,
};

export const AuthContext = createContext<AuthContextValue>(
  FALLBACK_AUTH_CONTEXT,
);

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
