import { useEffect, useState } from "react";
import axios from "axios";
import EventCard, { type EventSummary } from "../components/EventCard";
import SearchFilters from "../components/SearchFilters";
import apiClient from "../api/client";
import { useSearchParams } from "react-router-dom";

function getLoadErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ error?: { message?: unknown } }>(error)) {
    const message = error.response?.data?.error?.message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to load events. Please try again.";
}

function EventCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-64 animate-pulse rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
      data-testid="event-skeleton"
    >
      <div className="h-6 w-2/3 rounded bg-slate-200" />
      <div className="mt-6 h-4 w-1/2 rounded bg-slate-100" />
      <div className="mt-3 h-4 w-3/5 rounded bg-slate-100" />
      <div className="mt-10 h-8 w-1/3 rounded bg-slate-200" />
    </div>
  );
}

export default function EventsPage() {
  const [searchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    apiClient
      .get<EventSummary[]>("/events/search", {
        params: Object.fromEntries(new URLSearchParams(queryString).entries()),
      })
      .then((response) => {
        if (active) {
          setEvents(response.data);
          setLoading(false);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getLoadErrorMessage(requestError));
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [queryString, refreshVersion]);

  return (
    <section className="mx-auto max-w-6xl py-2">
      <section className="relative isolate mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-800 px-6 py-8 text-white shadow-xl shadow-indigo-950/10 sm:px-10 sm:py-10 lg:px-12 lg:py-12">
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-28 -z-10 h-80 w-80 rounded-full border-[36px] border-white/10"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-28 right-24 -z-10 h-56 w-56 rounded-full bg-fuchsia-400/20 blur-3xl"
        />
        <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
              <span aria-hidden="true" className="text-amber-300">✦</span>
              Make room for a great night
            </p>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Events
            </h1>
            <p className="mt-3 max-w-xl text-base leading-7 text-indigo-100 sm:text-lg">
              Find your next great experience, from live performances to
              unforgettable gatherings.
            </p>
          </div>
          <div
            aria-hidden="true"
            className="hidden h-36 w-36 rotate-6 items-center justify-center rounded-[2rem] border border-white/20 bg-white/10 text-6xl shadow-2xl shadow-indigo-950/30 backdrop-blur-sm md:flex lg:mr-8 lg:h-44 lg:w-44"
          >
            🎟️
          </div>
        </div>
      </section>

      <SearchFilters />

      {loading ? (
        <div
          aria-label="Loading events"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3"
        >
          {[0, 1, 2].map((skeleton) => (
            <EventCardSkeleton key={skeleton} />
          ))}
        </div>
      ) : error ? (
        <div
          className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-indigo-200 bg-white/80 px-6 py-14 text-center shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            No upcoming events right now.
          </h2>
          <p className="mt-2 text-slate-600">
            Check back soon to discover new experiences.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard
              event={event}
              key={event.id}
              onBookingSuccess={() =>
                setRefreshVersion((version) => version + 1)
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
