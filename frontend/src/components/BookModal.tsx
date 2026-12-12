import axios from "axios";
import { useState } from "react";
import type { EventSummary } from "./EventCard";
import { formatPrice } from "../utils/eventUtils";
import apiClient from "../api/client";

interface BookModalProps {
  event: EventSummary;
  onClose: () => void;
  onSuccess: () => void;
  onError: (message: string) => void;
}

function getBookingErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ error?: { message?: unknown } }>(error)) {
    const message = error.response?.data?.error?.message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to complete the booking. Please try again.";
}

export default function BookModal({
  event,
  onClose,
  onSuccess,
  onError,
}: BookModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  function updateTickets(value: number) {
    if (Number.isFinite(value)) {
      setTickets(Math.max(1, Math.min(event.seatsAvailable, Math.trunc(value))));
    }
  }

  async function handleConfirm() {
    setSubmitting(true);
    try {
      await apiClient.post(`/events/${event.id}/book`, { tickets });
      onSuccess();
    } catch (error) {
      onError(getBookingErrorMessage(error));
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="book-modal-title"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-white/50 sm:p-7"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              className="text-xl font-bold text-slate-900"
              id="book-modal-title"
            >
              Book tickets
            </h2>
            <p className="mt-1 text-sm text-slate-600">{event.name}</p>
          </div>
          <button
            aria-label="Close booking dialog"
            className="rounded-lg px-2 py-1 text-xl leading-none text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>

        <div className="mt-6">
          <label
            className="block text-sm font-medium text-slate-700"
            htmlFor={`ticket-quantity-${event.id}`}
          >
            Number of tickets
          </label>
          <div className="mt-2 flex items-center gap-3">
            <button
              aria-label="Decrease tickets"
              className="h-10 w-10 rounded-xl border border-slate-300 text-lg font-semibold text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={tickets <= 1 || submitting}
              onClick={() => updateTickets(tickets - 1)}
              type="button"
            >
              −
            </button>
            <input
              className="h-10 w-20 rounded-xl border border-slate-300 text-center text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              id={`ticket-quantity-${event.id}`}
              max={event.seatsAvailable}
              min={1}
              onChange={(changeEvent) =>
                updateTickets(Number(changeEvent.target.value))
              }
              type="number"
              value={tickets}
              disabled={submitting}
            />
            <button
              aria-label="Increase tickets"
              className="h-10 w-10 rounded-xl border border-slate-300 text-lg font-semibold text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={tickets >= event.seatsAvailable || submitting}
              onClick={() => updateTickets(tickets + 1)}
              type="button"
            >
              +
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-sm font-medium text-slate-600">Total</span>
          <span className="text-xl font-bold text-slate-900">
            {formatPrice(event.ticketPrice * tickets)}
          </span>
        </div>

        <button
          className="mt-6 w-full rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={submitting}
          onClick={() => void handleConfirm()}
          type="button"
        >
          {submitting ? "Booking..." : "Confirm booking"}
        </button>
      </section>
    </div>
  );
}
