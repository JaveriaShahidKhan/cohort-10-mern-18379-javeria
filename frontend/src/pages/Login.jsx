import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Alert from "../components/Alert";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../api/axiosInstance";

export default function Login() {
  const { login, token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from || "/";

  // Someone with a session already does not need the login form.
  if (token) return <Navigate to="/" replace />;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (fieldError === field) {
      setFieldError(null);
      setError("");
    }
  }

  function validate() {
    if (!form.email.trim()) return { field: "email", message: "Email is required" };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return { field: "email", message: "Enter a valid email address" };
    }
    if (!form.password) return { field: "password", message: "Password is required" };
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError.message);
      setFieldError(validationError.field);
      return;
    }

    setError("");
    setFieldError(null);
    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <section className="card auth__card">
        <div className="auth__logo">
          <Logo variant="full" size={60} />
        </div>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to read and write your notes.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            disabled={submitting}
            aria-invalid={fieldError === "email" ? true : undefined}
            aria-describedby={fieldError === "email" ? "login-error" : undefined}
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
            disabled={submitting}
            aria-invalid={fieldError === "password" ? true : undefined}
            aria-describedby={fieldError === "password" ? "login-error" : undefined}
          />

          <p className="muted auth__forgot">
            <Link to="/forgot-password">Forgot password?</Link>
          </p>

          <Alert id="login-error">{error}</Alert>

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="muted auth__switch">
          No account yet? <Link to="/signup">Create one</Link>
        </p>
      </section>
    </main>
  );
}
