import {
  act,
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
import { formatDateTime } from "../utils/eventUtils";

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const event = {
  id: "event-1",
  code: "MUSIC-2035",
  name: "Live Music Night",
  venue: "Riverside Hall",
  category: "MUSIC",
  dateTime: "2035-02-01T12:00:00.000Z",
  ticketPrice: 150000,
  seatsAvailable: 5,
};

function openEventsPage() {
  window.history.replaceState({}, "", "/events");
  return render(<App />);
}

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

function renderEventList(events: typeof event[]) {
  signIn();
  vi.mocked(apiClient.get).mockResolvedValue({ data: events } as never);
  openEventsPage();
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  window.history.replaceState({}, "", "/");
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
});

describe("events page", () => {
  it("requires login before requesting events", () => {
    openEventsPage();

    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it("shows loading skeletons while events are being fetched", async () => {
    signIn();
    let resolveRequest!: (response: unknown) => void;
    vi.mocked(apiClient.get).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }) as never,
    );

    openEventsPage();

    expect(screen.getAllByTestId("event-skeleton").length).toBeGreaterThan(0);

    await act(async () => {
      resolveRequest({ data: [event] });
    });
    expect(await screen.findByText("Live Music Night")).toBeInTheDocument();
  });

  it("renders event details, formatted price and date, and a low-seat hint", async () => {
    signIn();
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [
        event,
        {
          ...event,
          id: "event-2",
          name: "Plenty of Seats",
          category: "SPORTS",
          venue: "Central Arena",
          dateTime: "2035-02-01T13:00:00.000Z",
          ticketPrice: 220000,
          seatsAvailable: 6,
        },
      ],
    } as never);

    openEventsPage();

    expect(await screen.findByText("Live Music Night")).toBeInTheDocument();
    expect(screen.getByText("MUSIC")).toBeInTheDocument();
    expect(screen.getByText("Riverside Hall")).toBeInTheDocument();
    expect(screen.getByText(formatDateTime(event.dateTime))).toBeInTheDocument();
    expect(screen.getByText(/1,500\.00/)).toBeInTheDocument();
    expect(screen.getByText("5 seats left")).toBeInTheDocument();
    expect(screen.getByText("Only 5 left!")).toBeInTheDocument();
    expect(screen.getByText("6 seats left")).toBeInTheDocument();
    expect(screen.queryByText("Only 6 left!")).not.toBeInTheDocument();
    expect(apiClient.get).toHaveBeenLastCalledWith("/events/search", {
      params: {},
    });
  });

  it("shows an empty state when there are no upcoming events", async () => {
    signIn();
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as never);

    openEventsPage();

    expect(
      await screen.findByText("No upcoming events right now."),
    ).toBeInTheDocument();
  });

  it("shows an error state when loading events fails", async () => {
    signIn();
    vi.mocked(apiClient.get).mockRejectedValue(
      new Error("Unable to reach the events service."),
    );

    openEventsPage();

    expect(
      await screen.findByText("Unable to reach the events service."),
    ).toBeInTheDocument();
  });

  it("writes category, date, and price filters to the URL and search request", async () => {
    signIn();
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as never);

    openEventsPage();
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "CONCERT" },
    });
    fireEvent.change(screen.getByLabelText("From date"), {
      target: { value: "2035-02-01" },
    });
    fireEvent.change(screen.getByLabelText("Minimum price (INR)"), {
      target: { value: "1500.00" },
    });

    await waitFor(() => {
      expect(window.location.search).toContain("category=CONCERT");
      expect(window.location.search).toContain("dateFrom=2035-02-01");
      expect(window.location.search).toContain("minPrice=150000");
    });
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenLastCalledWith("/events/search", {
        params: {
          category: "CONCERT",
          dateFrom: "2035-02-01",
          minPrice: "150000",
        },
      });
    });
  });

  it("debounces text filters and resets all filter values and URL parameters", async () => {
    vi.useFakeTimers();
    signIn();
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as never);

    openEventsPage();
    fireEvent.change(screen.getByLabelText("Event name"), {
      target: { value: "Jazz" },
    });
    fireEvent.change(screen.getByLabelText("Venue"), {
      target: { value: "Riverside" },
    });

    expect(window.location.search).not.toContain("name=Jazz");
    expect(window.location.search).not.toContain("venue=Riverside");
    await act(async () => {
      vi.advanceTimersByTime(300);
      await Promise.resolve();
    });
    expect(window.location.search).toContain("name=Jazz");
    expect(window.location.search).toContain("venue=Riverside");

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(window.location.search).toBe("");
    expect(screen.getByLabelText("Event name")).toHaveValue("");
    expect(screen.getByLabelText("Venue")).toHaveValue("");
  });

  it("disables booking for sold-out and already-started events with clear labels", async () => {
    renderEventList([
      { ...event, id: "sold-out", name: "Sold Out Show", seatsAvailable: 0 },
      {
        ...event,
        id: "started",
        name: "Started Show",
        dateTime: "2020-01-01T12:00:00.000Z",
        seatsAvailable: 4,
      },
    ]);

    expect(await screen.findByText("Sold Out Show")).toBeInTheDocument();

    const soldOutCard = screen.getByText("Sold Out Show").closest("article");
    const startedCard = screen.getByText("Started Show").closest("article");
    expect(soldOutCard).not.toBeNull();
    expect(startedCard).not.toBeNull();
    if (!soldOutCard || !startedCard) {
      return;
    }

    const soldOutButton = within(soldOutCard).queryByRole("button", {
      name: "Sold out",
    });
    const startedButton = within(startedCard).queryByRole("button", {
      name: "Started",
    });
    expect(soldOutButton).not.toBeNull();
    expect(startedButton).not.toBeNull();
    if (soldOutButton && startedButton) {
      expect(soldOutButton).toBeDisabled();
      expect(startedButton).toBeDisabled();
    }
  });

  it("enables booking for an upcoming event with available seats", async () => {
    renderEventList([{ ...event, seatsAvailable: 4 }]);

    expect(await screen.findByText("Live Music Night")).toBeInTheDocument();
    const card = screen.getByText("Live Music Night").closest("article");
    expect(card).not.toBeNull();
    if (!card) {
      return;
    }

    const bookButton = within(card).queryByRole("button", { name: "Book" });
    expect(bookButton).not.toBeNull();
    if (bookButton) {
      expect(bookButton).toBeEnabled();
    }
  });

  it("limits ticket quantity, updates total price, and books the selected quantity", async () => {
    renderEventList([{ ...event, seatsAvailable: 2 }]);

    expect(await screen.findByText("Live Music Night")).toBeInTheDocument();
    const card = screen.getByText("Live Music Night").closest("article");
    expect(card).not.toBeNull();
    if (!card) {
      return;
    }

    const bookButton = within(card).queryByRole("button", { name: "Book" });
    expect(bookButton).not.toBeNull();
    if (!bookButton) {
      return;
    }
    fireEvent.click(bookButton);

    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    const quantity = within(dialog).getByLabelText("Number of tickets");
    expect(quantity).toHaveValue(1);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Decrease tickets" }),
    );
    expect(quantity).toHaveValue(1);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Increase tickets" }),
    );
    expect(quantity).toHaveValue(2);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Increase tickets" }),
    );
    expect(quantity).toHaveValue(2);
    expect(within(dialog).getByText("₹3,000.00")).toBeInTheDocument();

    vi.mocked(apiClient.post).mockResolvedValue({ data: {} } as never);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm booking" }),
    );

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/events/event-1/book", {
        tickets: 2,
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Booking confirmed!",
    );
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledTimes(2);
    });
  });

  it("shows a booking error toast when the booking request fails", async () => {
    renderEventList([{ ...event, seatsAvailable: 2 }]);
    vi.mocked(apiClient.post).mockRejectedValue(
      new Error("No seats are available."),
    );

    expect(await screen.findByText("Live Music Night")).toBeInTheDocument();
    const card = screen.getByText("Live Music Night").closest("article");
    expect(card).not.toBeNull();
    if (!card) {
      return;
    }

    const bookButton = within(card).queryByRole("button", { name: "Book" });
    expect(bookButton).not.toBeNull();
    if (!bookButton) {
      return;
    }
    fireEvent.click(bookButton);
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm booking" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No seats are available.",
    );
    expect(apiClient.get).toHaveBeenCalledTimes(1);
  });

  it("shows the server-provided booking error message", async () => {
    renderEventList([{ ...event, seatsAvailable: 2 }]);
    vi.mocked(apiClient.post).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: { error: { message: "Booking limit reached." } },
      },
    });

    expect(await screen.findByText("Live Music Night")).toBeInTheDocument();
    const card = screen.getByText("Live Music Night").closest("article");
    expect(card).not.toBeNull();
    if (!card) {
      return;
    }

    fireEvent.click(within(card).getByRole("button", { name: "Book" }));
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm booking" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Booking limit reached.",
    );
    expect(
      within(dialog).getByRole("button", { name: "Confirm booking" }),
    ).toBeEnabled();
  });
});
