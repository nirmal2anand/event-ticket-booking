import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "../api/client";
import App from "../App";
import { formatDateTime, formatPrice } from "../utils/eventUtils";

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const confirmedBooking = {
  id: "booking-1",
  tickets: 2,
  totalPrice: 300000,
  bookedAt: "2034-01-15T10:30:00.000Z",
  status: "CONFIRMED",
  canCancel: true,
  event: {
    name: "Autumn Concert",
    venue: "Riverside Hall",
    dateTime: "2035-02-01T12:00:00.000Z",
  },
};

function signIn() {
  localStorage.setItem("token", "test-token");
  localStorage.setItem(
    "user",
    JSON.stringify({
      id: "user-1",
      name: "Alex User",
      email: "alex@example.com",
      role: "USER",
    }),
  );
}

function renderMyBookings(bookings: object[]) {
  signIn();
  vi.mocked(apiClient.get).mockImplementation((url) =>
    Promise.resolve({
      data: url === "/bookings/me" ? bookings : [],
    }) as never,
  );
  window.history.replaceState({}, "", "/bookings");
  return render(<App />);
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  window.history.replaceState({}, "", "/");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("My Bookings page", () => {
  it("shows the server error when bookings cannot be loaded", async () => {
    signIn();
    vi.mocked(apiClient.get).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: { error: { message: "Bookings are temporarily unavailable." } },
      },
    });
    window.history.replaceState({}, "", "/bookings");
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bookings are temporarily unavailable.",
    );
  });

  it("shows booking event, ticket, price, booking date, and status details", async () => {
    renderMyBookings([confirmedBooking]);

    expect(await screen.findByText("Autumn Concert")).toBeInTheDocument();
    expect(screen.getByText("Riverside Hall")).toBeInTheDocument();
    expect(
      screen.getByText(formatDateTime(confirmedBooking.event.dateTime)),
    ).toBeInTheDocument();
    expect(screen.getByText("2 tickets")).toBeInTheDocument();
    expect(
      screen.getByText(formatPrice(confirmedBooking.totalPrice)),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatDateTime(confirmedBooking.bookedAt)),
    ).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
  });

  it("shows Cancel only for a booking whose canCancel value is true", async () => {
    renderMyBookings([
      confirmedBooking,
      {
        ...confirmedBooking,
        id: "booking-2",
        status: "CONFIRMED",
        canCancel: false,
        event: { ...confirmedBooking.event, name: "Started Event" },
      },
    ]);

    expect(await screen.findByText("Autumn Concert")).toBeInTheDocument();
    const cancellableCard = screen
      .getByText("Autumn Concert")
      .closest("article");
    const nonCancellableCard = screen
      .getByText("Started Event")
      .closest("article");
    expect(cancellableCard).not.toBeNull();
    expect(nonCancellableCard).not.toBeNull();
    if (!cancellableCard || !nonCancellableCard) {
      return;
    }

    expect(
      within(cancellableCard).getByRole("button", { name: "Cancel" }),
    ).toBeInTheDocument();
    expect(
      within(nonCancellableCard).queryByRole("button", { name: "Cancel" }),
    ).toBeNull();
  });

  it("waits for confirmation before calling the cancel API", async () => {
    renderMyBookings([confirmedBooking]);
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { status: "CANCELLED" },
    } as never);

    expect(await screen.findByText("Autumn Concert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    expect(apiClient.post).not.toHaveBeenCalled();
    if (!dialog) {
      return;
    }

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm cancellation" }),
    );

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        "/bookings/booking-1/cancel",
      );
    });
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).toBeNull();
  });

  it("shows a cancellation server error and leaves the booking cancellable", async () => {
    renderMyBookings([confirmedBooking]);
    vi.mocked(apiClient.post).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: { error: { message: "Cancellation is no longer available." } },
      },
    });

    expect(await screen.findByText("Autumn Concert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm cancellation" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Cancellation is no longer available.",
    );
    expect(
      within(dialog).getByRole("button", { name: "Confirm cancellation" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Cancel" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cancelled")).toBeNull();
  });

  it("shows cancelled bookings with a Cancelled badge and no Cancel button", async () => {
    renderMyBookings([
      {
        ...confirmedBooking,
        status: "CANCELLED",
        canCancel: false,
      },
    ]);

    expect(await screen.findByText("Autumn Concert")).toBeInTheDocument();
    const bookingCard = screen.getByText("Autumn Concert").closest("article");
    expect(bookingCard).not.toBeNull();
    if (!bookingCard) {
      return;
    }

    expect(within(bookingCard).getByText("Cancelled")).toBeInTheDocument();
    expect(
      within(bookingCard).queryByRole("button", { name: "Cancel" }),
    ).toBeNull();
  });
});
