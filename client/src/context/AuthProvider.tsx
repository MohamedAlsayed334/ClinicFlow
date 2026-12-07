import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getCurrentUser,
  isUnauthorizedError,
  loginUser,
  logoutUser,
  registerUser,
  setSessionHandlers,
  type LoginInput,
  type RegisterInput,
  type User,
} from "../api";
import { clearStoredAppointments } from "../utils/bookingStorage";
import { AuthContext, type AuthContextValue } from "./authContextValue";

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const me = useCallback(async (): Promise<User | null> => {
    try {
      const response = await getCurrentUser();
      setUser(response.user);
      return response.user;
    } catch (error) {
      if (isUnauthorizedError(error)) {
        setUser(null);
        return null;
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    return setSessionHandlers({
      onUnauthorized: () => {
        setUser(null);
      },
      onAdminForbidden: () => {
        void me().catch(() => undefined);
      },
    });
  }, [me]);

  useEffect(() => {
    let active = true;
    async function loadInitialUser() {
      try {
        const response = await getCurrentUser();
        if (active) {
          setUser(response.user);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    void loadInitialUser();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<User> => {
    const response = await loginUser(input);
    setUser(response.user);
    return response.user;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<User> => {
    const response = await registerUser(input);
    setUser(response.user);
    return response.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutUser().catch(() => undefined);
    } finally {
      setUser(null);
      clearStoredAppointments();
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      me,
      login,
      register,
      logout,
    }),
    [user, isLoading, me, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
