import { useEffect } from "react";
import { AlertCircle, X } from "lucide-react";

// Small, fixed in-page notification. It is deliberately not a dialog: it never
// traps focus or blocks the editor, and it disappears on its own.
export default function Toast({ message, tone = "error", onDismiss, duration = 4000 }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => onDismiss?.(), duration);
    return () => clearTimeout(timer);
  }, [message, duration, onDismiss]);

  if (!message) return null;

  return (
    <div className={`toast toast--${tone}`} role="status" aria-live="polite">
      <AlertCircle className="toast__icon" size={17} aria-hidden="true" />
      <span className="toast__message">{message}</span>
      <button
        type="button"
        className="toast__close"
        aria-label="Dismiss notification"
        onClick={() => onDismiss?.()}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
