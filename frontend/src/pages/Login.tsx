import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAuthErrorMessage, isValidEmail } from "../utils/authForm";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmailError = isValidEmail(email)
      ? ""
      : "Enter a valid email address.";
    const nextPasswordError = password.length > 0 ? "" : "Password is required.";
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setServerError("");

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/events", { replace: true });
    } catch (error) {
      setServerError(getAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-indigo-950/5 sm:p-8">
      <div className="mb-7 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">
          Welcome back
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Log in</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to manage your event tickets.
        </p>
      </div>

      <form className="space-y-5" noValidate onSubmit={handleSubmit}>
        {serverError && (
          <p
            className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {serverError}
          </p>
        )}
        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="login-email"
          >
            Email
          </label>
          <input
            autoComplete="email"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-slate-900 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            id="login-email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            value={email}
            aria-describedby={emailError ? "login-email-error" : undefined}
            aria-invalid={Boolean(emailError)}
          />
          {emailError && (
            <p className="mt-1 text-sm text-red-600" id="login-email-error">
              {emailError}
            </p>
          )}
        </div>
        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="login-password"
          >
            Password
          </label>
          <input
            autoComplete="current-password"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-slate-900 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            id="login-password"
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            value={password}
            aria-describedby={passwordError ? "login-password-error" : undefined}
            aria-invalid={Boolean(passwordError)}
          />
          {passwordError && (
            <p className="mt-1 text-sm text-red-600" id="login-password-error">
              {passwordError}
            </p>
          )}
        </div>
        <button
          className="w-full rounded-xl bg-indigo-700 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={submitting}
          type="submit"
        >
          {submitting ? "Signing in..." : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New here?{" "}
        <Link className="font-semibold text-indigo-600 hover:text-indigo-700" to="/register">
          Create an account
        </Link>
      </p>
    </section>
  );
}
