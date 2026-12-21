import { Link } from "react-router-dom";
import { CheckCircle2, Clock3, Pencil, Repeat, RotateCcw, StickyNote, Trash2, X } from "lucide-react";
import {
  formatLongDate,
  formatReminderTime,
  isReminderCompleted,
  isReminderOverdue,
  recurrenceLabel,
} from "../utils/reminderDates";

// Compact event-detail panel used by the Calendar when an event is clicked.
export default function ReminderDetail({ reminder, onClose, onEdit, onToggleComplete, onDelete, busy = false }) {
  if (!reminder) return null;
  const completed = isReminderCompleted(reminder);
  const overdue = isReminderOverdue(reminder);

  return (
    <section className="reminder-detail card" aria-label="Reminder details">
      <div className="reminder-detail__header">
        <div>
          <span className={`status-pill status-pill--${completed ? "completed" : overdue ? "overdue" : "upcoming"}`}>
            {completed ? "Completed" : overdue ? "Overdue" : "Upcoming"}
          </span>
          <h3>{reminder.title}</h3>
        </div>
        <button type="button" className="icon-button" aria-label="Close reminder details" onClick={onClose}>
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      {reminder.description ? <p className="reminder-detail__description">{reminder.description}</p> : null}

      <dl className="reminder-detail__meta">
        <div>
          <dt><Clock3 size={15} aria-hidden="true" /> When</dt>
          <dd>
            {formatLongDate(reminder.remindAt)} · {formatReminderTime(reminder.remindAt)}
            {reminder.timezone ? <span className="muted"> ({reminder.timezone})</span> : null}
          </dd>
        </div>
        {reminder.recurrence && reminder.recurrence !== "none" ? (
          <div>
            <dt><Repeat size={15} aria-hidden="true" /> Repeats</dt>
            <dd>{recurrenceLabel(reminder)}</dd>
          </div>
        ) : null}
        {reminder.note ? (
          <div>
            <dt><StickyNote size={15} aria-hidden="true" /> Linked note</dt>
            <dd>
              <Link to={`/notes/${reminder.note.id}`} className="inline-link">
                {reminder.note.title}
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="reminder-detail__actions">
        <button type="button" className="btn btn--accent btn--sm" onClick={onToggleComplete} disabled={busy}>
          {completed ? <RotateCcw size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
          {completed ? "Reopen" : "Complete"}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onEdit} disabled={busy}>
          <Pencil size={15} aria-hidden="true" /> Edit
        </button>
        <button type="button" className="btn btn--ghost btn--sm reminder-detail__delete" onClick={onDelete} disabled={busy}>
          <Trash2 size={15} aria-hidden="true" /> Delete
        </button>
      </div>
    </section>
  );
}
