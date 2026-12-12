import { useEffect, useState } from "react";
import { useLocation, useNavigationType, useSearchParams } from "react-router-dom";

const categories = ["CONCERT", "CONFERENCE", "SPORTS", "THEATRE"];
const inputClass =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100";

function minorUnitsToMajorUnits(value: string | null): string {
  if (value === null || !/^\d+$/.test(value)) {
    return "";
  }
  return (Number(value) / 100).toFixed(2);
}

function majorUnitsToMinorUnits(value: string): string {
  if (value.trim() === "") {
    return "";
  }
  const amount = Number(value);
  return Number.isFinite(amount) ? String(Math.round(amount * 100)) : "";
}

export default function SearchFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [name, setName] = useState(() => searchParams.get("name") ?? "");
  const [venue, setVenue] = useState(() => searchParams.get("venue") ?? "");
  const [category, setCategory] = useState(
    () => searchParams.get("category") ?? "",
  );
  const [dateFrom, setDateFrom] = useState(
    () => searchParams.get("dateFrom") ?? "",
  );
  const [dateTo, setDateTo] = useState(() => searchParams.get("dateTo") ?? "");
  const [minPrice, setMinPrice] = useState(() =>
    minorUnitsToMajorUnits(searchParams.get("minPrice")),
  );
  const [maxPrice, setMaxPrice] = useState(() =>
    minorUnitsToMajorUnits(searchParams.get("maxPrice")),
  );
  const queryString = searchParams.toString();

  function updateSearchParam(key: string, value: string) {
    setSearchParams((currentParams) => {
      const updatedParams = new URLSearchParams(currentParams);
      if (value) {
        updatedParams.set(key, value);
      } else {
        updatedParams.delete(key);
      }
      return updatedParams;
    });
  }

  useEffect(() => {
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();
    if (
      (searchParams.get("name") ?? "") === trimmedName &&
      (searchParams.get("venue") ?? "") === trimmedVenue
    ) {
      return;
    }
    const timeout = window.setTimeout(() => {
      const updatedParams = new URLSearchParams(searchParams);
      if (trimmedName) {
        updatedParams.set("name", trimmedName);
      } else {
        updatedParams.delete("name");
      }
      if (trimmedVenue) {
        updatedParams.set("venue", trimmedVenue);
      } else {
        updatedParams.delete("venue");
      }
      setSearchParams(updatedParams);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [name, venue, queryString]);

  useEffect(() => {
    if (navigationType !== "POP") {
      return;
    }
    setName(searchParams.get("name") ?? "");
    setVenue(searchParams.get("venue") ?? "");
    setCategory(searchParams.get("category") ?? "");
    setDateFrom(searchParams.get("dateFrom") ?? "");
    setDateTo(searchParams.get("dateTo") ?? "");
    setMinPrice(minorUnitsToMajorUnits(searchParams.get("minPrice")));
    setMaxPrice(minorUnitsToMajorUnits(searchParams.get("maxPrice")));
  }, [location.key]);

  function resetFilters() {
    setName("");
    setVenue("");
    setCategory("");
    setDateFrom("");
    setDateTo("");
    setMinPrice("");
    setMaxPrice("");
    setSearchParams(new URLSearchParams());
  }

  return (
    <section
      aria-label="Search filters"
      className="mb-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-slate-900">Find events</h2>
        <button
          className="rounded-lg px-3 py-2 text-sm font-semibold text-indigo-800 transition-colors hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          onClick={resetFilters}
          type="button"
        >
          Reset
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">
          Event name
          <input
            className={inputClass}
            onChange={(event) => setName(event.target.value)}
            placeholder="Search by name"
            type="search"
            value={name}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Venue
          <input
            className={inputClass}
            onChange={(event) => setVenue(event.target.value)}
            placeholder="Search by venue"
            type="search"
            value={venue}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Category
          <select
            className={inputClass}
            onChange={(event) => {
              setCategory(event.target.value);
              updateSearchParam("category", event.target.value);
            }}
            value={category}
          >
            <option value="">All categories</option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {option.charAt(0) + option.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          From date
          <input
            className={inputClass}
            onChange={(event) => {
              setDateFrom(event.target.value);
              updateSearchParam("dateFrom", event.target.value);
            }}
            type="date"
            value={dateFrom}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          To date
          <input
            className={inputClass}
            onChange={(event) => {
              setDateTo(event.target.value);
              updateSearchParam("dateTo", event.target.value);
            }}
            type="date"
            value={dateTo}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Minimum price (INR)
          <input
            className={inputClass}
            min="0"
            onChange={(event) => {
              const value = event.target.value;
              setMinPrice(value);
              updateSearchParam("minPrice", majorUnitsToMinorUnits(value));
            }}
            step="0.01"
            type="number"
            value={minPrice}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Maximum price (INR)
          <input
            className={inputClass}
            min="0"
            onChange={(event) => {
              const value = event.target.value;
              setMaxPrice(value);
              updateSearchParam("maxPrice", majorUnitsToMinorUnits(value));
            }}
            step="0.01"
            type="number"
            value={maxPrice}
          />
        </label>
      </div>
    </section>
  );
}
