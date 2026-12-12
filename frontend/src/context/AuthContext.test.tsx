import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import apiClient from "../api/client";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../api/client", () => ({
  default: {
    post: vi.fn(),
  },
}));

const user = {
  id: "user-1",
  name: "Alex User",
  email: "alex@example.com",
  role: "USER",
};

function AuthStateProbe() {
  const { token, user: currentUser, isAdmin, login, register, logout } = useAuth();

  return (
    <div>
      <output data-testid="token">{token ?? ""}</output>
      <output data-testid="user">{currentUser ? JSON.stringify(currentUser) : ""}</output>
      <output data-testid="is-admin">{String(isAdmin)}</output>
      <button onClick={() => void login("alex@example.com", "password123")}>
        Login
      </button>
      <button
        onClick={() =>
          void register("Alex User", "alex@example.com", "password123")
        }
      >
        Register
      </button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

function renderAuthState() {
  return render(
    <AuthProvider>
      <AuthStateProbe />
    </AuthProvider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("AuthContext", () => {
  it("stores the login token and user and updates context state", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { token: "login-token", user },
    });

    renderAuthState();
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(screen.getByTestId("token")).toHaveTextContent("login-token");
      expect(screen.getByTestId("user")).toHaveTextContent(JSON.stringify(user));
    });
    expect(localStorage.getItem("token")).toBe("login-token");
    expect(JSON.parse(localStorage.getItem("user") ?? "null")).toEqual(user);
    expect(apiClient.post).toHaveBeenCalledWith("/auth/login", {
      email: "alex@example.com",
      password: "password123",
    });
  });

  it("stores the registration token and user and updates context state", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { token: "registration-token", user },
    });

    renderAuthState();
    fireEvent.click(screen.getByRole("button", { name: "Register" }));

    await waitFor(() => {
      expect(screen.getByTestId("token")).toHaveTextContent(
        "registration-token",
      );
      expect(screen.getByTestId("user")).toHaveTextContent(JSON.stringify(user));
    });
    expect(localStorage.getItem("token")).toBe("registration-token");
    expect(JSON.parse(localStorage.getItem("user") ?? "null")).toEqual(user);
    expect(apiClient.post).toHaveBeenCalledWith("/auth/register", {
      name: "Alex User",
      email: "alex@example.com",
      password: "password123",
    });
  });

  it("clears the token and user on logout", async () => {
    localStorage.setItem("token", "existing-token");
    localStorage.setItem("user", JSON.stringify(user));

    renderAuthState();
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => {
      expect(screen.getByTestId("token")).toBeEmptyDOMElement();
      expect(screen.getByTestId("user")).toBeEmptyDOMElement();
    });
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("restores token and user from localStorage on load", () => {
    localStorage.setItem("token", "restored-token");
    localStorage.setItem("user", JSON.stringify(user));

    renderAuthState();

    expect(screen.getByTestId("token")).toHaveTextContent("restored-token");
    expect(screen.getByTestId("user")).toHaveTextContent(JSON.stringify(user));
  });

  it("clears malformed stored authentication data on load", () => {
    localStorage.setItem("token", "stale-token");
    localStorage.setItem("user", "{invalid json");

    renderAuthState();

    expect(screen.getByTestId("token")).toBeEmptyDOMElement();
    expect(screen.getByTestId("user")).toBeEmptyDOMElement();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("sets isAdmin only for a user with the ADMIN role", () => {
    localStorage.setItem("token", "admin-token");
    localStorage.setItem(
      "user",
      JSON.stringify({ ...user, role: "ADMIN" }),
    );

    const { unmount } = renderAuthState();
    expect(screen.getByTestId("is-admin")).toHaveTextContent("true");

    unmount();
    localStorage.setItem("user", JSON.stringify(user));
    renderAuthState();
    expect(screen.getByTestId("is-admin")).toHaveTextContent("false");
  });
});
