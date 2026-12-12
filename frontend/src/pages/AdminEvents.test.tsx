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

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const event = {
  id: "event-1",
  code: "TECH-001",
  name: "Technology Summit",
  venue: "Grand Hall",
  category: "CONFERENCE",
  dateTime: "2035-02-01T12:00:00.000Z",
  ticketPrice: 150000,
  seatsAvailable: 80,
};

function renderAdminPage(events: object[] = [event], role = "ADMIN") {
  localStorage.setItem("token", "test-token");
  localStorage.setItem(
    "user",
    JSON.stringify({
      id: "user-1",
      name: "Alex User",
      email: "alex@example.com",
      role,
    }),
  );
  vi.mocked(apiClient.get).mockImplementation((url) =>
    Promise.resolve({ data: url === "/events" ? events : [] }) as never,
  );
  window.history.replaceState({}, "", "/admin");
  return render(<App />);
}

function expectAdminPage() {
  const heading = screen.queryByRole("heading", { name: "Manage events" });
  expect(heading).not.toBeNull();
  return heading !== null;
}

function fillEventForm() {
  fireEvent.change(screen.getByLabelText("Code"), {
    target: { value: "TECH-002" },
  });
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "New Tech Summit" },
  });
  fireEvent.change(screen.getByLabelText("Venue"), {
    target: { value: "City Centre" },
  });
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "CONFERENCE" },
  });
  fireEvent.change(screen.getByLabelText("Date and time"), {
    target: { value: "2035-02-02T18:00" },
  });
  fireEvent.change(screen.getByLabelText("Price (INR)"), {
    target: { value: "1500.00" },
  });
  fireEvent.change(screen.getByLabelText("Seats"), {
    target: { value: "50" },
  });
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

describe("admin events page", () => {
  it("allows only admins to access the page", () => {
    renderAdminPage([], "USER");

    expect(screen.queryByRole("heading", { name: "Manage events" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Events" })).toBeInTheDocument();
  });

  it("shows a server error when the event list cannot be loaded", async () => {
    localStorage.setItem("token", "test-token");
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: "user-1",
        name: "Alex User",
        email: "alex@example.com",
        role: "ADMIN",
      }),
    );
    vi.mocked(apiClient.get).mockRejectedValue(
      new Error("Unable to load admin events."),
    );
    window.history.replaceState({}, "", "/admin");
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load admin events.",
    );
  });

  it("lists events and opens an edit form with the selected event", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }

    expect(await screen.findByText("Technology Summit")).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /TECH-001/ });
    expect(within(row).getByText("Grand Hall")).toBeInTheDocument();
    expect(within(row).getByText("Conference")).toBeInTheDocument();

    fireEvent.click(
      within(row).getByRole("button", { name: "Edit TECH-001" }),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Code")).toHaveValue("TECH-001");
    expect(screen.getByLabelText("Name")).toHaveValue("Technology Summit");
  });

  it("creates an event with minor-unit price sent to the API", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.post).mockResolvedValue({ data: event } as never);

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));
    fillEventForm();
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/events", {
        code: "TECH-002",
        name: "New Tech Summit",
        venue: "City Centre",
        category: "CONFERENCE",
        dateTime: new Date("2035-02-02T18:00").toISOString(),
        ticketPrice: 150000,
        seatsAvailable: 50,
      });
    });
  });

  it("rejects invalid event values without calling the API", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));
    fillEventForm();
    fireEvent.change(screen.getByLabelText("Price (INR)"), {
      target: { value: "-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    expect(
      await screen.findByText("Enter valid values for all event fields."),
    ).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("shows a duplicate event code server error inline in the form", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.post).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: { message: "An event with this code already exists." },
        },
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));
    fillEventForm();
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    expect(
      await screen.findByText("An event with this code already exists."),
    ).toBeInTheDocument();
  });

  it("updates an event from its edit form", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.put).mockResolvedValue({
      data: { ...event, name: "Updated Summit" },
    } as never);

    const row = await screen.findByRole("row", { name: /TECH-001/ });
    fireEvent.click(
      within(row).getByRole("button", { name: "Edit TECH-001" }),
    );
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Updated Summit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(apiClient.put).toHaveBeenCalledWith(
        "/events/event-1",
        expect.objectContaining({ name: "Updated Summit" }),
      );
    });
  });

  it("confirms before deleting and clearly reports when bookings block deletion", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.delete).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: {
            message: "Cannot delete an event with confirmed bookings.",
          },
        },
      },
    });

    const row = await screen.findByRole("row", { name: /TECH-001/ });
    fireEvent.click(
      within(row).getByRole("button", { name: "Delete TECH-001" }),
    );

    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    expect(apiClient.delete).not.toHaveBeenCalled();
    if (!dialog) {
      return;
    }

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm delete" }),
    );

    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith("/events/event-1");
    });
    expect(
      await within(dialog).findByText(
        "Cannot delete an event with confirmed bookings.",
      ),
    ).toBeInTheDocument();
  });

  it("deletes an event after confirmation and refreshes the table", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.delete).mockResolvedValue({ data: {} } as never);

    const row = await screen.findByRole("row", { name: /TECH-001/ });
    fireEvent.click(
      within(row).getByRole("button", { name: "Delete TECH-001" }),
    );
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as never);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm delete" }),
    );

    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith("/events/event-1");
      expect(apiClient.get).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Event deleted.",
    );
    expect(
      screen.queryByRole("row", { name: /TECH-001/ }),
    ).not.toBeInTheDocument();
  });

  it("adds a positive whole number of seats and refreshes the event table", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { ...event, seatsAvailable: 85 },
    } as never);

    const row = await screen.findByRole("row", { name: /TECH-001/ });
    fireEvent.click(
      within(row).getByRole("button", { name: "Add seats TECH-001" }),
    );
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    fireEvent.change(within(dialog).getByLabelText("Seats to add"), {
      target: { value: "5" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add seats" }),
    );

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        "/events/event-1/add-seats",
        { seats: 5 },
      );
      expect(apiClient.get).toHaveBeenCalledTimes(2);
    });
  });

  it("rejects zero, negative, and fractional seat counts without calling the API", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }

    const row = await screen.findByRole("row", { name: /TECH-001/ });
    fireEvent.click(
      within(row).getByRole("button", { name: "Add seats TECH-001" }),
    );
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    const seatsInput = within(dialog).getByLabelText("Seats to add");
    const submitButton = within(dialog).getByRole("button", {
      name: "Add seats",
    });
    for (const value of ["0", "-1", "1.5"]) {
      fireEvent.change(seatsInput, { target: { value } });
      fireEvent.click(submitButton);
      expect(
        within(dialog).getByText("Enter a whole number of at least 1."),
      ).toBeInTheDocument();
    }
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("shows a server error when adding seats fails", async () => {
    renderAdminPage();
    if (!expectAdminPage()) {
      return;
    }
    vi.mocked(apiClient.post).mockRejectedValue({
      isAxiosError: true,
      response: {
        data: { error: { message: "Event not found." } },
      },
    });

    const row = await screen.findByRole("row", { name: /TECH-001/ });
    fireEvent.click(
      within(row).getByRole("button", { name: "Add seats TECH-001" }),
    );
    const dialog = screen.queryByRole("dialog");
    expect(dialog).not.toBeNull();
    if (!dialog) {
      return;
    }

    fireEvent.change(within(dialog).getByLabelText("Seats to add"), {
      target: { value: "5" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add seats" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Event not found.",
    );
  });
});
