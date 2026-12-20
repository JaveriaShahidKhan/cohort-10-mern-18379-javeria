import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ShieldCheck, X } from "lucide-react";
import Alert from "./Alert";
import { apiErrorMessage } from "../api/axiosInstance";
import * as authApi from "../api/auth.api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function DialogShell({
  open,
  title,
  eyebrow,
  description,
  onClose,
  busy = false,
  role = "dialog",
  children,
}) {
  const titleId = useId();
  const panelRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    previousFocusRef.current = document.activeElement;
    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target = panel.querySelector(
        "input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)",
      );
      (target || panel).focus();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (!busy) {
          event.preventDefault();
          onClose();
        }
        return;
      }

      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !panel.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal settings-modal"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal__panel card settings-dialog"
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="settings-dialog__head">
          <div>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 id={titleId}>{title}</h2>
            {description ? <p className="settings-dialog__description muted">{description}</p> : null}
          </div>
          <button
            type="button"
            className="icon-button settings-dialog__close"
            aria-label="Close dialog"
            onClick={onClose}
            disabled={busy}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="settings-dialog__body">{children}</div>
      </div>
    </div>
  );
}

export function AccountDetailsDialog({ open, user, onClose, onUpdated, onSuccess }) {
  const fieldId = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(user?.name ?? "");
    setEmail(user?.email ?? "");
    setError("");
    setBusy(false);
  }, [open, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError("Name must be 2 to 100 characters.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 150) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const updated = await authApi.updateProfile({ name: trimmedName, email: trimmedEmail });
      onUpdated(updated);
      onSuccess("Account details updated.");
      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogShell
      open={open}
      title="Account details"
      eyebrow="Profile"
      description="Update the name and sign-in email on your Notemind account."
      onClose={onClose}
      busy={busy}
    >
      <form className="settings-form" onSubmit={handleSubmit} noValidate>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="form-field">
          <label htmlFor={`${fieldId}-name`}>Name</label>
          <input
            id={`${fieldId}-name`}
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            maxLength={100}
            disabled={busy}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${fieldId}-email`}>Email</label>
          <input
            id={`${fieldId}-email`}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={150}
            disabled={busy}
            required
          />
          <p className="form-hint">Changing your email changes the address you sign in with.</p>
        </div>
        <div className="settings-dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

export function ChangePasswordDialog({ open, onClose, onSuccess }) {
  const fieldId = useId();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setBusy(false);
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError("New password must include a letter and a number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      onSuccess("Password updated. Use the new password next time you sign in.");
      onClose();
    } catch (submitError) {
      setError(apiErrorMessage(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogShell
      open={open}
      title="Change password"
      eyebrow="Security"
      description="Choose a new password for your account."
      onClose={onClose}
      busy={busy}
    >
      <form className="settings-form" onSubmit={handleSubmit} noValidate>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="form-field">
          <label htmlFor={`${fieldId}-current`}>Current password</label>
          <input
            id={`${fieldId}-current`}
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            disabled={busy}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${fieldId}-new`}>New password</label>
          <input
            id={`${fieldId}-new`}
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            disabled={busy}
            required
          />
          <p className="form-hint">At least 8 characters, including a letter and a number.</p>
        </div>
        <div className="form-field">
          <label htmlFor={`${fieldId}-confirm`}>Confirm new password</label>
          <input
            id={`${fieldId}-confirm`}
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            disabled={busy}
            required
          />
        </div>
        <div className="settings-dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Updating..." : "Update password"}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

export function SecurityDialog({ open, onClose }) {
  return (
    <DialogShell
      open={open}
      title="Security & Sessions"
      eyebrow="Security"
      description="Where your account is currently signed in."
      onClose={onClose}
    >
      <div className="settings-session">
        <span className="settings-session__icon" aria-hidden="true">
          <ShieldCheck size={20} />
        </span>
        <div>
          <p className="settings-session__title">Active on this device</p>
          <p className="muted">
            You are signed in on this browser. Session management controls are not available yet.
          </p>
        </div>
      </div>
      <div className="settings-dialog__actions">
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </DialogShell>
  );
}

export function DeleteAccountDialog({ open, onClose, onDeleted }) {
  const fieldId = useId();
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmText("");
    setPassword("");
    setError("");
    setBusy(false);
  }, [open]);

  const canDelete = confirmText === "DELETE" && password.length > 0 && !busy;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canDelete) return;
    setError("");
    setBusy(true);
    try {
      await authApi.deleteAccount(password);
      onDeleted();
    } catch (submitError) {
      setError(apiErrorMessage(submitError));
      setBusy(false);
    }
  }

  return (
    <DialogShell
      open={open}
      title="Delete account"
      eyebrow="Danger zone"
      onClose={onClose}
      busy={busy}
      role="alertdialog"
    >
      <form className="settings-form" onSubmit={handleSubmit} noValidate>
        <div className="settings-danger-box">
          <AlertCircle size={19} aria-hidden="true" />
          <p>
            This permanently deletes your account and every note, tag, favorite and preference
            attached to it. This action cannot be undone.
          </p>
        </div>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="form-field">
          <label htmlFor={`${fieldId}-confirm`}>
            Type <strong>DELETE</strong> to confirm
          </label>
          <input
            id={`${fieldId}-confirm`}
            type="text"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            autoComplete="off"
            spellCheck="false"
            placeholder="DELETE"
            disabled={busy}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${fieldId}-password`}>Password</label>
          <input
            id={`${fieldId}-password`}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            disabled={busy}
          />
        </div>
        <div className="settings-dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn--danger" disabled={!canDelete}>
            {busy ? "Deleting..." : "Delete my account"}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}
