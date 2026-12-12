import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const linkClass =
  "rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";

export default function Navbar() {
  const { token, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-indigo-100/80 bg-white/90 shadow-sm backdrop-blur-md">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4"
      >
        <Link
          className="inline-flex items-center gap-2 rounded-lg text-xl font-extrabold tracking-tight text-indigo-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
          to="/events"
        >
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-base text-white shadow-sm"
          >
            E
          </span>
          <span>Evently</span>
        </Link>
        <div className="flex flex-wrap items-center gap-1">
          <Link className={linkClass} to="/events">
            Events
          </Link>
          {token ? (
            <>
              <Link className={linkClass} to="/bookings">
                My Bookings
              </Link>
              {isAdmin && (
                <Link className={linkClass} to="/admin">
                  Admin
                </Link>
              )}
              <button
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                onClick={handleLogout}
                type="button"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className={linkClass} to="/login">
                Log in
              </Link>
              <Link
                className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-800 hover:shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                to="/register"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
