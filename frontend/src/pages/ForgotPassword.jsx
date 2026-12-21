import { useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/Alert";
import Logo from "../components/Logo";
import { apiErrorMessage } from "../api/axiosInstance";
import { forgotPassword } from "../api/auth.api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!email.trim()) {
      setError("Email is required");
      setFieldError("email");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address");
      setFieldError("email");
      return;
    }

    setError("");
    setFieldError(null);
    setSubmitting(true);
    try {
      const response = await forgotPassword(email.trim());
      setMessage(response.message);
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
        <h1>Reset your password</h1>
        <p className="muted">
          Enter the email you signed up with and we will send you a link to choose a new password.
        </p>

        {message ? (
          <>
            <Alert tone="success">{message}</Alert>
            <p className="muted">
              The link is valid for a short time and can only be used once. Check your spam folder if
              it does not arrive.
            </p>
            <p className="muted auth__switch">
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldError === "email") {
                  setFieldError(null);
                  setError("");
                }
              }}
              disabled={submitting}
              aria-invalid={fieldError === "email" ? true : undefined}
              aria-describedby={fieldError === "email" ? "forgot-error" : undefined}
            />

            <Alert id="forgot-error">{error}</Alert>

            <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
              {submitting ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        {!message ? (
          <p className="muted auth__switch">
            Remembered it? <Link to="/login">Sign in</Link>
          </p>
        ) : null}
      </section>
    </main>
  );
}
