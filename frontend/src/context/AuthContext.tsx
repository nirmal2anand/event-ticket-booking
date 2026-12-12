import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import apiClient from "../api/client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getStoredUser(): AuthUser | null {
  const storedUser = localStorage.getItem("user");
  if (!storedUser) {
    return null;
  }

  try {
    return JSON.parse(storedUser) as AuthUser;
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("token"),
  );

  function storeAuthentication(authentication: AuthResponse) {
    localStorage.setItem("token", authentication.token);
    localStorage.setItem("user", JSON.stringify(authentication.user));
    setToken(authentication.token);
    setUser(authentication.user);
  }

  async function login(email: string, password: string) {
    const response = await apiClient.post<AuthResponse>("/auth/login", {
      email,
      password,
    });
    storeAuthentication(response.data);
  }

  async function register(name: string, email: string, password: string) {
    const response = await apiClient.post<AuthResponse>("/auth/register", {
      name,
      email,
      password,
    });
    storeAuthentication(response.data);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  }

  const value = useMemo(
    () => ({ token, user, isAdmin: user?.role === "ADMIN", login, register, logout }),
    [token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
