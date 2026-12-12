import axios from "axios";
import { useEffect, useState } from "react";
import apiClient from "../api/client";
import { formatDateTime, formatPrice } from "../utils/eventUtils";

interface MyBooking {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: string;
  canCancel: boolean;
  event: {
    name: string;
    venue: string;
    dateTime: string;
  };
}

function getRequestErrorMessage(error: unknown): string {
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

function statusLabel(status: string): string {
  return status === "CANCELLED" ? "Cancelled" : "Confirmed";
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<MyBooking | null>(null);
  const [cancelError, setCancelError] = useState("");
  const [cancelSuccess, setCancelSuccess] = useState("");
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;

    apiClient
      .get<MyBooking[]>("/bookings/me")
      .then((response) => {
        if (active) {
          setBookings(response.data);
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(getRequestErrorMessage(error));
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function confirmCancellation() {
    if (!selectedBooking) {
      return;
    }

    setCancelling(true);
    setCancelError("");
    try {
      await apiClient.post(`/bookings/${selectedBooking.id}/cancel`);
      setBookings((currentBookings) =>
        currentBookings.map((booking) =>
          booking.id === selectedBooking.id
            ? { ...booking, status: "CANCELLED", canCancel: false }
            : booking,
        ),
      );
      setCancelSuccess(`Booking for ${selectedBooking.event.name} cancelled.`);
      setSelectedBooking(null);
    } catch (error) {
      setCancelError(getRequestErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <section className="mx-auto max-w-5xl py-2">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">
          Your tickets
        </p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
          My Bookings
        </h1>
      </div>

      {cancelSuccess && (
        <p
          className="mb-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {cancelSuccess}
        </p>
      )}

      {loading ? (
        <p className="text-slate-600" role="status">
          Loading your bookings...
        </p>
      ) : loadError ? (
        <p
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          {loadError}
        </p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-xl font-semibold text-slate-900">
            You have no bookings yet.
          </h2>
          <p className="mt-2 text-slate-600">
            Your booked events will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => (
            <article
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-950/5 sm:p-6"
              key={booking.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {booking.event.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {booking.event.venue}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    booking.status === "CANCELLED"
                      ? "bg-slate-100 text-slate-600"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {statusLabel(booking.status)}
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-slate-500">Event date</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {formatDateTime(booking.event.dateTime)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tickets</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {booking.tickets}{" "}
                    {booking.tickets === 1 ? "ticket" : "tickets"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Total</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {formatPrice(booking.totalPrice)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Booked</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {formatDateTime(booking.bookedAt)}
                  </dd>
                </div>
              </dl>

              {booking.canCancel && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <button
                    className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    onClick={() => {
                      setCancelError("");
                      setSelectedBooking(booking);
                    }}
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <section
            aria-labelledby="cancel-booking-title"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-white/50"
            role="dialog"
          >
            <h2
              className="text-xl font-bold text-slate-900"
              id="cancel-booking-title"
            >
              Cancel booking?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to cancel your booking for{" "}
              {selectedBooking.event.name}?
            </p>
            {cancelError && (
              <p
                className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
                role="alert"
              >
                {cancelError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                disabled={cancelling}
                onClick={() => setSelectedBooking(null)}
                type="button"
              >
                Keep booking
              </button>
              <button
                className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={cancelling}
                onClick={() => void confirmCancellation()}
                type="button"
              >
                {cancelling ? "Cancelling..." : "Confirm cancellation"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
