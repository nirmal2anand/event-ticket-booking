import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import AdminRoute from "./AdminRoute";
import ProtectedRoute from "./ProtectedRoute";

const user = {
  id: "user-1",
  name: "Alex User",
  email: "alex@example.com",
  role: "USER",
};

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}</output>;
}

function renderRoutes(initialPath: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <CurrentPath />
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/" element={<p>Home page</p>} />
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <p>Protected page</p>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <p>Admin page</p>
              </AdminRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("route guards", () => {
  it("redirects logged-out visitors to /login", () => {
    renderRoutes("/protected");

    expect(screen.getByTestId("current-path")).toHaveTextContent("/login");
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Protected page")).not.toBeInTheDocument();
  });

  it("allows a logged-in user to see a protected page", () => {
    localStorage.setItem("token", "user-token");
    localStorage.setItem("user", JSON.stringify(user));

    renderRoutes("/protected");

    expect(screen.getByTestId("current-path")).toHaveTextContent("/protected");
    expect(screen.getByText("Protected page")).toBeInTheDocument();
  });

  it("redirects a normal user away from an admin page", () => {
    localStorage.setItem("token", "user-token");
    localStorage.setItem("user", JSON.stringify(user));

    renderRoutes("/admin");

    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
    expect(screen.getByText("Home page")).toBeInTheDocument();
    expect(screen.queryByText("Admin page")).not.toBeInTheDocument();
  });

  it("allows an admin to see an admin page", () => {
    localStorage.setItem("token", "admin-token");
    localStorage.setItem(
      "user",
      JSON.stringify({ ...user, role: "ADMIN" }),
    );

    renderRoutes("/admin");

    expect(screen.getByTestId("current-path")).toHaveTextContent("/admin");
    expect(screen.getByText("Admin page")).toBeInTheDocument();
  });
});
