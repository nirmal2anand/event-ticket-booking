import { useState } from "react";
import {
  formatDateTime,
  formatPrice,
  isEventStarted,
  isSoldOut,
} from "../utils/eventUtils";
import BookModal from "./BookModal";

export interface EventSummary {
  id: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

interface EventCardProps {
  event: EventSummary;
  onBookingSuccess: () => void;
}

const categoryStyles: Record<string, { icon: string; className: string }> = {
  CONCERT: {
    icon: "♫",
    className: "bg-rose-50 text-rose-800 ring-rose-200",
  },
  CONFERENCE: {
    icon: "✦",
    className: "bg-blue-50 text-blue-800 ring-blue-200",
  },
  SPORTS: {
    icon: "↗",
    className: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  },
  THEATRE: {
    icon: "◈",
    className: "bg-violet-50 text-violet-800 ring-violet-200",
  },
};

export default function EventCard({
  event,
  onBookingSuccess,
}: EventCardProps) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const soldOut = isSoldOut(event);
  const started = isEventStarted(event.dateTime, new Date());
  const hasLowSeats = event.seatsAvailable > 0 && event.seatsAvailable <= 5;
  const categoryStyle = categoryStyles[event.category] ?? {
    icon: "✦",
    className: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-950/10 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold leading-snug text-slate-950 transition-colors group-hover:text-indigo-900">
          {event.name}
        </h2>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ring-inset ${categoryStyle.className}`}
        >
          <span aria-hidden="true" className="text-sm leading-none">
            {categoryStyle.icon}
          </span>
          {event.category}
        </span>
      </div>
      <div className="mt-5 space-y-3 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <span aria-hidden="true">📍</span>
          <span>{event.venue}</span>
        </p>
        <p className="flex items-center gap-2">
          <span aria-hidden="true">🗓</span>
          <time dateTime={event.dateTime}>{formatDateTime(event.dateTime)}</time>
        </p>
      </div>
      <div className="mt-auto flex items-end justify-between gap-4 border-t border-slate-100 pt-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Ticket price
          </p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {formatPrice(event.ticketPrice)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-slate-700">
            {event.seatsAvailable}{" "}
            {event.seatsAvailable === 1 ? "seat" : "seats"} left
          </p>
          {hasLowSeats && (
            <p className="mt-1 text-xs font-semibold text-amber-700">
              Only {event.seatsAvailable} left!
            </p>
          )}
          {soldOut && (
            <p className="mt-1 text-xs font-semibold text-red-600">Sold out</p>
          )}
        </div>
      </div>
      <button
        className="mt-5 w-full rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white shadow-sm transition duration-200 hover:bg-indigo-800 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600 disabled:shadow-none"
        disabled={soldOut || started}
        onClick={() => {
          setToast(null);
          setBookingOpen(true);
        }}
        type="button"
      >
        {soldOut ? "Sold out" : started ? "Started" : "Book"}
      </button>
      {toast && (
        <p
          className={`fixed right-4 top-4 z-[60] max-w-sm rounded-lg px-4 py-3 text-sm shadow-lg ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-800"
          }`}
          role={toast.type === "success" ? "status" : "alert"}
        >
          {toast.message}
        </p>
      )}
      {bookingOpen && (
        <BookModal
          event={event}
          onClose={() => setBookingOpen(false)}
          onError={(message) => setToast({ type: "error", message })}
          onSuccess={() => {
            setBookingOpen(false);
            setToast({ type: "success", message: "Booking confirmed!" });
            onBookingSuccess();
          }}
        />
      )}
    </article>
  );
}
