import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "../components/Alert";
import Logo from "../components/Logo";
import { apiErrorMessage } from "../api/axiosInstance";
import { resetPassword } from "../api/auth.api";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    if (password.length < 8) {
      return { field: "password", message: "Password must be at least 8 characters" };
    }
    if (!/[A-Za-z]/.test(password)) {
      return { field: "password", message: "Password must contain a letter" };
    }
    if (!/[0-9]/.test(password)) {
      return { field: "password", message: "Password must contain a number" };
    }
    if (password !== confirm) {
      return { field: "confirm", message: "Passwords do not match" };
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
      await resetPassword({ token, password });
      setDone(true);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <main className="auth">
        <section className="card auth__card">
          <div className="auth__logo">
            <Logo variant="full" size={60} />
          </div>
          <h1>Choose a new password</h1>
          <Alert>This reset link is missing its token. Request a new link to continue.</Alert>
          <p className="muted auth__switch">
            <Link to="/forgot-password">Request a new link</Link>
          </p>
        </section>
      </main>
    );
  }

  if (done) {
    return (
      <main className="auth">
        <section className="card auth__card">
          <div className="auth__logo">
            <Logo variant="full" size={60} />
          </div>
          <h1>Choose a new password</h1>
          <Alert tone="success">Your password has been updated.</Alert>
          <p className="muted auth__switch">
            <Link to="/login">Sign in with your new password</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth">
      <section className="card auth__card">
        <div className="auth__logo">
          <Logo variant="full" size={60} />
        </div>
        <h1>Choose a new password</h1>
        <p className="muted">Pick something at least 8 characters long with a letter and a number.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="password">New password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (fieldError === "password") {
                setFieldError(null);
                setError("");
              }
            }}
            disabled={submitting}
            aria-invalid={fieldError === "password" ? true : undefined}
            aria-describedby={fieldError === "password" ? "reset-error" : undefined}
          />

          <label htmlFor="confirm">Confirm new password</label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              if (fieldError === "confirm") {
                setFieldError(null);
                setError("");
              }
            }}
            disabled={submitting}
            aria-invalid={fieldError === "confirm" ? true : undefined}
            aria-describedby={fieldError === "confirm" ? "reset-error" : undefined}
          />

          <Alert id="reset-error">{error}</Alert>

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? "Saving..." : "Save new password"}
          </button>
        </form>

        <p className="muted auth__switch">
          <Link to="/forgot-password">Request a new link</Link> · <Link to="/login">Back to sign in</Link>
        </p>
      </section>
    </main>
  );
}
