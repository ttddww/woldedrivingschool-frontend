import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useState,
  type ReactNode,
} from "react";

import { api, clearToken, getToken, setToken } from "../api";

export type User = {
  id?: string | number;
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  programId?: number | string | null;

  courseId?: string | null;

  drivingExperience?: string;
  preferredTime?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notes?: string;

  email: string;
  phone: string;
  role?: string;

  program?: {
    id: number;
    name: string;
    priceCents: number;
    currency: string;
  } | null;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;

  register: (incoming: User & { password: string }) => Promise<string | null>;

  login: (email: string, password: string) => Promise<string | null>;

  logout: () => void;

  refreshUser: () => Promise<void>;

  enroll: (courseId: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_KEY = "wolde-session";

// Restore previously saved user information.
function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

// Save or remove user information.
function saveUser(next: User | null) {
  if (next) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

// Get HTTP status from API errors when available.
function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const err = error as {
    status?: number;
    response?: { status?: number };
  };

  return err.status ?? err.response?.status;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());

  const [loading, setLoading] = useState(true);

  // Restore and verify the session when the application loads.
  const refreshUser = useCallback(async () => {
    const token = getToken();

    if (!token) {
      clearToken();
      setUser(null);
      saveUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await api<{ user: User }>("/api/auth/me");

      if (!data?.user) {
        throw new Error("Invalid authentication response.");
      }

      const storedUser = getStoredUser();

      const nextUser: User = {
        ...data.user,
        courseId:
          data.user.courseId ??
          (String(data.user.id) === String(storedUser?.id)
            ? storedUser?.courseId
            : null) ??
          null,
      };

      setUser(nextUser);
      saveUser(nextUser);
    } catch (error) {
      console.error("Session verification failed:", error);

      const status = getErrorStatus(error);

      // Only clear the session when authentication is rejected.
      if (status === 401 || status === 403) {
        clearToken();
        setUser(null);
        saveUser(null);
      }

      // For network/server errors, retain the existing session
      // and cached user instead of logging the student out.
    } finally {
      setLoading(false);
    }
  }, []);

  // Run authentication restoration on application startup.
  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,

      // REGISTER
      register: async (incoming) => {
        try {
          const data = await api<{
            token: string;
            user: User;
          }>("/api/auth/register", {
            method: "POST",
            body: JSON.stringify(incoming),
          });

          setToken(data.token);

          const nextUser: User = {
            ...data.user,
            courseId: data.user.courseId ?? null,
          };

          setUser(nextUser);
          saveUser(nextUser);

          return null;
        } catch (error) {
          return error instanceof Error
            ? error.message
            : "Registration failed.";
        }
      },

      // LOGIN
      login: async (email, password) => {
        try {
          const data = await api<{
            token: string;
            user: User;
          }>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({
              email: email.trim(),
              password,
            }),
          });

          if (!data?.token || !data?.user) {
            return "Invalid login response from server.";
          }

          setToken(data.token);

          const nextUser: User = {
            ...data.user,
            courseId: data.user.courseId ?? null,
          };

          setUser(nextUser);
          saveUser(nextUser);

          return null;
        } catch (error) {
          return error instanceof Error
            ? error.message
            : "Email or password is incorrect.";
        }
      },

      // LOGOUT
      logout: () => {
        clearToken();
        saveUser(null);
        setUser(null);
      },

      // REFRESH SESSION
      refreshUser,

      // ENROLL IN COURSE
      enroll: async (courseId: string) => {
        if (!user) {
          throw new Error("Please log in before enrolling.");
        }

        if (!courseId) {
          throw new Error("A course must be selected.");
        }

        const nextUser: User = {
          ...user,
          courseId,
        };

        setUser(nextUser);
        saveUser(nextUser);
      },
    }),
    [user, loading, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
