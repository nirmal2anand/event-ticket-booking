import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "../api/client";
import App from "../App";

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn(),
  },
}));

const user = {
  id: "user-1",
  name: "Alex User",
  email: "alex@example.com",
  role: "USER",
};

function openPage(path: string) {
  window.history.replaceState({}, "", path);
  return render(<App />);
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("authentication pages", () => {
  it("shows inline login validation without calling the API", () => {
    openPage("/login");

    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("shows a server error for duplicate registration email", async () => {
    vi.mocked(apiClient.post).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: { message: "An account with this email already exists." },
        },
      },
    });
    openPage("/register");
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Alex User" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("An account with this email already exists."),
    ).toBeInTheDocument();
  });

  it("shows a network error when login cannot reach the server", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(
      new Error("Network unavailable."),
    );
    openPage("/login");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Network unavailable.",
    );
  });

  it("navigates to events after successful login", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { token: "login-token", user },
    });
    openPage("/login");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/events");
    });
    expect(
      await screen.findByRole("heading", { name: "Events" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Bookings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
  });

  it("navigates to events after successful registration", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { token: "registration-token", user },
    });
    openPage("/register");
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Alex User" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(window.location.pathname).toBe("/events");
    });
    expect(
      await screen.findByRole("heading", { name: "Events" }),
    ).toBeInTheDocument();
  });

  it("shows public navbar links when logged out", () => {
    openPage("/events");

    expect(screen.getByRole("link", { name: "Events" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "My Bookings" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
  });

  it("shows account links and Admin only for an admin", () => {
    localStorage.setItem("token", "admin-token");
    localStorage.setItem("user", JSON.stringify({ ...user, role: "ADMIN" }));
    openPage("/events");

    expect(screen.getByRole("link", { name: "My Bookings" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Admin" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();
  });
});
