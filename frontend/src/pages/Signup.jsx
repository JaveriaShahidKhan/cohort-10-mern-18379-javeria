import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Alert from "../components/Alert";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../api/axiosInstance";

export default function Signup() {
  const { signup, token } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Someone with a session already does not need the signup form.
  if (token) return <Navigate to="/" replace />;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (fieldError === field) {
      setFieldError(null);
      setError("");
    }
  }

  // Mirrors the backend rules so the first failure is caught before the request.
  function validate() {
    const name = form.name.trim();
    if (name.length < 2 || name.length > 100) {
      return { field: "name", message: "Name must be 2 to 100 characters" };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return { field: "email", message: "Enter a valid email address" };
    }
    if (form.password.length < 8) {
      return { field: "password", message: "Password must be at least 8 characters" };
    }
    if (!/[A-Za-z]/.test(form.password)) {
      return { field: "password", message: "Password must contain a letter" };
    }
    if (!/[0-9]/.test(form.password)) {
      return { field: "password", message: "Password must contain a number" };
    }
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
      await signup({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate("/", { replace: true });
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
        <h1>Create your account</h1>
        <p className="muted">Your notes are private to you.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="name">Name</label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            disabled={submitting}
            aria-invalid={fieldError === "name" ? true : undefined}
            aria-describedby={fieldError === "name" ? "signup-error" : undefined}
          />

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            disabled={submitting}
            aria-invalid={fieldError === "email" ? true : undefined}
            aria-describedby={fieldError === "email" ? "signup-error" : undefined}
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
            disabled={submitting}
            aria-invalid={fieldError === "password" ? true : undefined}
            aria-describedby={fieldError === "password" ? "signup-error" : undefined}
          />
          <small className="muted">At least 8 characters, with a letter and a number.</small>

          <Alert id="signup-error">{error}</Alert>

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="muted auth__switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
