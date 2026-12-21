import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Alert from "./Alert";
import { apiErrorMessage } from "../api/axiosInstance";
import { createReminder, updateReminder } from "../api/reminders.api";
import {
  defaultReminderLocalValue,
  fromDateTimeLocalValue,
  getBrowserTimezone,
  toDateTimeLocalValue,
} from "../utils/reminderDates";

const RECURRENCE_OPTIONS = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "custom", label: "Custom (every N days)" },
];

function buildInitialState(initialReminder, initialDate) {
  return {
    title: initialReminder?.title ?? "",
    description: initialReminder?.description ?? "",
    remindAtLocal: initialReminder?.remindAt
      ? toDateTimeLocalValue(initialReminder.remindAt)
      : initialDate
        ? toDateTimeLocalValue(initialDate)
        : defaultReminderLocalValue(),
    recurrence: initialReminder?.recurrence ?? "none",
    recurrenceInterval: String(initialReminder?.recurrenceInterval ?? 1),
    noteId: initialReminder?.noteId ? String(initialReminder.noteId) : "",
  };
}

export default function ReminderDialog({ open, reminder = null, initialDate = null, notes = [], onClose, onSaved }) {
  const [form, setForm] = useState(() => buildInitialState(reminder, initialDate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef(null);
  const titleRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialState(reminder, initialDate));
    setError("");
    setSaving(false);
    const timer = setTimeout(() => titleRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [open, reminder, initialDate]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKey(event) {
      if (event.key === "Escape" && !saving) {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const notesForSelect = [...notes];
  if (reminder?.note && !notesForSelect.some((note) => note.id === reminder.note.id)) {
    notesForSelect.unshift({ id: reminder.note.id, title: reminder.note.title });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const title = form.title.trim();
    if (!title) {
      setError("Give this reminder a title.");
      return;
    }
    const remindAt = fromDateTimeLocalValue(form.remindAtLocal);
    if (!remindAt) {
      setError("Choose a valid date and time.");
      return;
    }
    if (form.recurrence === "custom") {
      const interval = Number(form.recurrenceInterval);
      if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
        setError("Custom recurrence must be between 1 and 365 days.");
        return;
      }
    }

    const payload = {
      title,
      description: form.description.trim() || null,
      remindAt,
      timezone: getBrowserTimezone(),
      recurrence: form.recurrence,
      recurrenceInterval: form.recurrence === "custom" ? Number(form.recurrenceInterval) : 1,
      noteId: form.noteId ? Number(form.noteId) : null,
    };

    setSaving(true);
    setError("");
    try {
      const saved = reminder ? await updateReminder(reminder.id, payload) : await createReminder(payload);
      onSaved?.(saved);
      onClose();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal"
      role="presentation"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal__panel card reminder-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reminder-dialog-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="reminder-dialog__header">
          <div>
            <p className="eyebrow">{reminder ? "Edit reminder" : "New reminder"}</p>
            <h2 id="reminder-dialog-title">{reminder ? "Update reminder" : "Schedule a reminder"}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={saving}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="reminder-form" onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="reminder-title">
            <span>Title</span>
            <input
              ref={titleRef}
              id="reminder-title"
              type="text"
              maxLength={200}
              required
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="e.g. Review project brief"
            />
          </label>

          <label className="form-field" htmlFor="reminder-description">
            <span>Description <em className="muted">optional</em></span>
            <textarea
              id="reminder-description"
              rows={3}
              maxLength={4000}
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Anything you want to remember when this fires"
            />
          </label>

          <div className="reminder-form__row">
            <label className="form-field" htmlFor="reminder-when">
              <span>Date &amp; time</span>
              <input
                id="reminder-when"
                type="datetime-local"
                required
                value={form.remindAtLocal}
                onChange={(event) => update("remindAtLocal", event.target.value)}
              />
              <small className="muted">Stored in UTC, shown in {getBrowserTimezone()}.</small>
            </label>

            <label className="form-field" htmlFor="reminder-recurrence">
              <span>Repeat</span>
              <select
                id="reminder-recurrence"
                value={form.recurrence}
                onChange={(event) => update("recurrence", event.target.value)}
              >
                {RECURRENCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {form.recurrence === "custom" ? (
            <label className="form-field" htmlFor="reminder-interval">
              <span>Repeat every (days)</span>
              <input
                id="reminder-interval"
                type="number"
                min="1"
                max="365"
                step="1"
                value={form.recurrenceInterval}
                onChange={(event) => update("recurrenceInterval", event.target.value)}
              />
              <small className="muted">The next occurrence is created when you complete this one.</small>
            </label>
          ) : null}

          <label className="form-field" htmlFor="reminder-note">
            <span>Link to a note <em className="muted">optional</em></span>
            <select id="reminder-note" value={form.noteId} onChange={(event) => update("noteId", event.target.value)}>
              <option value="">No linked note</option>
              {notesForSelect.map((note) => (
                <option key={note.id} value={note.id}>
                  {note.title}
                </option>
              ))}
            </select>
          </label>

          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="modal__actions reminder-form__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn--accent" disabled={saving}>
              {saving ? "Saving…" : reminder ? "Save changes" : "Create reminder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
