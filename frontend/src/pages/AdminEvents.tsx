import axios from "axios";
import { useEffect, useState, type FormEvent } from "react";
import apiClient from "../api/client";
import { formatDateTime, formatPrice } from "../utils/eventUtils";

interface AdminEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: string;
  seats: string;
}

const categories = ["CONCERT", "CONFERENCE", "SPORTS", "THEATRE"];
const inputClass =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100";

const emptyForm: EventFormValues = {
  code: "",
  name: "",
  venue: "",
  category: "CONCERT",
  dateTime: "",
  price: "",
  seats: "",
};

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ error?: { message?: unknown } }>(error)) {
    const message = error.response?.data?.error?.message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

function toLocalDateTimeInput(value: string): string {
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function categoryLabel(category: string): string {
  return category.charAt(0) + category.slice(1).toLowerCase();
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AdminEvent | null>(null);
  const [formValues, setFormValues] = useState<EventFormValues>(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminEvent | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [seatsEvent, setSeatsEvent] = useState<AdminEvent | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState("");
  const [seatsError, setSeatsError] = useState("");
  const [addingSeats, setAddingSeats] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    apiClient
      .get<AdminEvent[]>("/events")
      .then((response) => {
        if (active) {
          setEvents(response.data);
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(getErrorMessage(error));
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshVersion]);

  function openCreateForm() {
    setEditingEvent(null);
    setFormValues(emptyForm);
    setFormError("");
    setFormOpen(true);
  }

  function openEditForm(event: AdminEvent) {
    setEditingEvent(event);
    setFormValues({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalDateTimeInput(event.dateTime),
      price: (event.ticketPrice / 100).toFixed(2),
      seats: String(event.seatsAvailable),
    });
    setFormError("");
    setFormOpen(true);
  }

  function updateFormValue(field: keyof EventFormValues, value: string) {
    setFormValues((current) => ({ ...current, [field]: value }));
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const ticketPrice = Number(formValues.price);
    const seatsAvailable = Number(formValues.seats);
    const dateTime = new Date(formValues.dateTime);
    if (
      !formValues.code.trim() ||
      !formValues.name.trim() ||
      !formValues.venue.trim() ||
      !formValues.dateTime ||
      !Number.isFinite(dateTime.getTime()) ||
      !Number.isFinite(ticketPrice) ||
      ticketPrice < 0 ||
      !Number.isInteger(seatsAvailable) ||
      seatsAvailable < 0
    ) {
      setFormError("Enter valid values for all event fields.");
      return;
    }

    const eventData = {
      code: formValues.code.trim(),
      name: formValues.name.trim(),
      venue: formValues.venue.trim(),
      category: formValues.category,
      dateTime: dateTime.toISOString(),
      ticketPrice: Math.round(ticketPrice * 100),
      seatsAvailable,
    };

    setSaving(true);
    try {
      if (editingEvent) {
        await apiClient.put(`/events/${editingEvent.id}`, eventData);
        setNotice("Event updated.");
      } else {
        await apiClient.post("/events", eventData);
        setNotice("Event created.");
      }
      setFormOpen(false);
      setRefreshVersion((version) => version + 1);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteCandidate) {
      return;
    }

    setDeleting(true);
    setDeleteError("");
    try {
      await apiClient.delete(`/events/${deleteCandidate.id}`);
      setNotice("Event deleted.");
      setDeleteCandidate(null);
      setRefreshVersion((version) => version + 1);
    } catch (error) {
      setDeleteError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  async function submitAddSeats(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const seats = Number(seatsToAdd);
    if (!Number.isInteger(seats) || seats < 1) {
      setSeatsError("Enter a whole number of at least 1.");
      return;
    }

    if (!seatsEvent) {
      return;
    }

    setSeatsError("");
    setAddingSeats(true);
    try {
      await apiClient.post(`/events/${seatsEvent.id}/add-seats`, { seats });
      setNotice("Seats added.");
      setSeatsEvent(null);
      setSeatsToAdd("");
      setRefreshVersion((version) => version + 1);
    } catch (error) {
      setSeatsError(getErrorMessage(error));
    } finally {
      setAddingSeats(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl py-2">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">
            Administration
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
            Manage events
          </h1>
          <p className="mt-2 text-slate-600">
            Create, update, and remove upcoming events.
          </p>
        </div>
        <button
          className="rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-800 hover:shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          onClick={openCreateForm}
          type="button"
        >
          Add event
        </button>
      </div>

      {notice && (
        <p
          className="mb-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </p>
      )}
      {loadError && (
        <p
          className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          {loadError}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold" scope="col">Code</th>
              <th className="px-4 py-3 font-semibold" scope="col">Event</th>
              <th className="px-4 py-3 font-semibold" scope="col">Category</th>
              <th className="px-4 py-3 font-semibold" scope="col">Venue</th>
              <th className="px-4 py-3 font-semibold" scope="col">Date and time</th>
              <th className="px-4 py-3 font-semibold" scope="col">Price</th>
              <th className="px-4 py-3 font-semibold" scope="col">Seats</th>
              <th className="px-4 py-3 font-semibold" scope="col">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td className="px-4 py-8 text-center text-slate-500" colSpan={8}>
                  Loading events...
                </td>
              </tr>
            ) : events.length === 0 ? (
              <tr>
                <td className="px-4 py-8 text-center text-slate-500" colSpan={8}>
                  No upcoming events found.
                </td>
              </tr>
            ) : (
              events.map((event) => (
                <tr
                  className="transition-colors hover:bg-indigo-50/40"
                  key={event.id}
                >
                  <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-900">
                    {event.code}
                  </td>
                  <td className="min-w-48 px-4 py-4 font-medium text-slate-900">
                    {event.name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {categoryLabel(event.category)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {event.venue}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {formatDateTime(event.dateTime)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {formatPrice(event.ticketPrice)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {event.seatsAvailable}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        aria-label={`Edit ${event.code}`}
                        className="rounded-lg px-2 py-1 font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        onClick={() => openEditForm(event)}
                        type="button"
                      >
                        Edit
                      </button>
                      <button
                        aria-label={`Delete ${event.code}`}
                        className="rounded-lg px-2 py-1 font-semibold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteCandidate(event);
                        }}
                        type="button"
                      >
                        Delete
                      </button>
                      <button
                        aria-label={`Add seats ${event.code}`}
                        className="rounded-lg px-2 py-1 font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                        onClick={() => {
                          setSeatsEvent(event);
                          setSeatsToAdd("");
                          setSeatsError("");
                        }}
                        type="button"
                      >
                        Add seats
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <section
            aria-labelledby="event-modal-title"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-white/50 sm:p-7"
            role="dialog"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2
                className="text-xl font-bold text-slate-900"
                id="event-modal-title"
              >
                {editingEvent ? "Edit event" : "Add event"}
              </h2>
              <button
                aria-label="Close event form"
                className="rounded-lg px-2 py-1 text-xl leading-none text-slate-500 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                onClick={() => setFormOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>
            <form
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              noValidate
              onSubmit={(event) => void saveEvent(event)}
            >
              {formError && (
                <p
                  className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2"
                  role="alert"
                >
                  {formError}
                </p>
              )}
              <label className="text-sm font-medium text-slate-700">
                Code
                <input
                  className={inputClass}
                  onChange={(event) =>
                    updateFormValue("code", event.target.value)
                  }
                  required
                  value={formValues.code}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Name
                <input
                  className={inputClass}
                  onChange={(event) =>
                    updateFormValue("name", event.target.value)
                  }
                  required
                  value={formValues.name}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Venue
                <input
                  className={inputClass}
                  onChange={(event) =>
                    updateFormValue("venue", event.target.value)
                  }
                  required
                  value={formValues.venue}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Category
                <select
                  className={inputClass}
                  onChange={(event) =>
                    updateFormValue("category", event.target.value)
                  }
                  value={formValues.category}
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Date and time
                <input
                  className={inputClass}
                  onChange={(event) =>
                    updateFormValue("dateTime", event.target.value)
                  }
                  required
                  type="datetime-local"
                  value={formValues.dateTime}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Price (INR)
                <input
                  className={inputClass}
                  min="0"
                  onChange={(event) =>
                    updateFormValue("price", event.target.value)
                  }
                  required
                  step="0.01"
                  type="number"
                  value={formValues.price}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Seats
                <input
                  className={inputClass}
                  min="0"
                  onChange={(event) =>
                    updateFormValue("seats", event.target.value)
                  }
                  required
                  step="1"
                  type="number"
                  value={formValues.seats}
                />
              </label>
              <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
                <button
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={saving}
                  type="submit"
                >
                  {saving
                    ? "Saving..."
                    : editingEvent
                      ? "Save changes"
                      : "Create event"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <section
            aria-labelledby="delete-event-title"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-white/50"
            role="dialog"
          >
            <h2
              className="text-xl font-bold text-slate-900"
              id="delete-event-title"
            >
              Delete event?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Delete {deleteCandidate.name}? This action cannot be undone.
            </p>
            {deleteError && (
              <p
                className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
                role="alert"
              >
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                disabled={deleting}
                onClick={() => setDeleteCandidate(null)}
                type="button"
              >
                Keep event
              </button>
              <button
                className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                type="button"
              >
                {deleting ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </section>
        </div>
      )}

      {seatsEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section
            aria-labelledby="add-seats-title"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
          >
            <h2
              className="text-xl font-bold text-slate-900"
              id="add-seats-title"
            >
              Add seats
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Add seats to {seatsEvent.name}.
            </p>
            <form className="mt-5" noValidate onSubmit={submitAddSeats}>
              <label className="block text-sm font-medium text-slate-700">
                Seats to add
                <input
                  autoFocus
                  className={inputClass}
                  min="1"
                  onChange={(event) => setSeatsToAdd(event.target.value)}
                  required
                  step="1"
                  type="number"
                  value={seatsToAdd}
                />
              </label>
              {seatsError && (
                <p
                  className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
                  role="alert"
                >
                  {seatsError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3">
                <button
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  disabled={addingSeats}
                  onClick={() => setSeatsEvent(null)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={addingSeats}
                  type="submit"
                >
                  {addingSeats ? "Adding..." : "Add seats"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
