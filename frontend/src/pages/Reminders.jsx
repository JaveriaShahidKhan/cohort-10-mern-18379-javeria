import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Pencil,
  Plus,
  Repeat,
  StickyNote,
  Timer,
  Trash2,
} from "lucide-react";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import ReminderDialog from "../components/ReminderDialog";
import { apiErrorMessage } from "../api/axiosInstance";
import { getNotes } from "../api/notes.api";
import {
  deleteReminder,
  getReminders,
  setReminderCompleted,
  snoozeReminder,
} from "../api/reminders.api";
import { getNotificationPreferences, updateNotificationPreferences } from "../api/notifications.api";
import {
  formatLongDate,
  formatReminderDate,
  formatReminderTime,
  isReminderCompleted,
  isReminderOverdue,
  recurrenceLabel,
  shortRecurrenceLabel,
} from "../utils/reminderDates";

const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

const SNOOZE_OPTIONS = [
  { minutes: 10, label: "10 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 1440, label: "1 day" },
  { minutes: 10080, label: "1 week" },
];

function SnoozeMenu({ reminder, onSnooze, busy }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointer(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="popover-anchor" ref={wrapperRef}>
      <button
        type="button"
        className="icon-button"
        aria-label={`Snooze ${reminder.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((current) => !current)}
      >
        <Timer size={17} aria-hidden="true" />
      </button>
      {open ? (
        <div className="popover-menu" role="menu" aria-label="Snooze duration">
          <p className="popover-menu__label">Remind me in</p>
          {SNOOZE_OPTIONS.map((option) => (
            <button
              key={option.minutes}
              type="button"
              role="menuitem"
              className="popover-menu__item"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                onSnooze(reminder, option.minutes);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ReminderRow({ reminder, highlighted, busy, onToggleComplete, onEdit, onDelete, onSnooze }) {
  const completed = isReminderCompleted(reminder);
  const overdue = isReminderOverdue(reminder);
  const status = completed ? "completed" : overdue ? "overdue" : "upcoming";

  return (
    <li
      id={`reminder-${reminder.id}`}
      className={`reminder-row${completed ? " reminder-row--completed" : ""}${highlighted ? " reminder-row--highlighted" : ""}`}
    >
      <button
        type="button"
        className={`reminder-row__check reminder-row__check--${status}`}
        aria-label={completed ? `Reopen ${reminder.title}` : `Complete ${reminder.title}`}
        aria-pressed={completed}
        disabled={busy}
        onClick={() => onToggleComplete(reminder, !completed)}
      >
        {completed ? <CheckCircle2 size={21} aria-hidden="true" /> : <Circle size={21} aria-hidden="true" />}
      </button>

      <div className="reminder-row__body">
        <div className="reminder-row__titleline">
          <h3 className="reminder-row__title">{reminder.title}</h3>
          <span className={`status-pill status-pill--${status}`}>
            {completed ? "Completed" : overdue ? "Overdue" : "Upcoming"}
          </span>
          {reminder.recurrence && reminder.recurrence !== "none" ? (
            <span className="meta-pill" title={recurrenceLabel(reminder)}>
              <Repeat size={12} aria-hidden="true" /> {shortRecurrenceLabel(reminder)}
            </span>
          ) : null}
        </div>
        {reminder.description ? <p className="reminder-row__description">{reminder.description}</p> : null}
        <div className="reminder-row__meta">
          <span>
            <Clock3 size={14} aria-hidden="true" />
            {formatLongDate(reminder.remindAt)} · {formatReminderTime(reminder.remindAt)}
          </span>
          {completed && reminder.completedAt ? (
            <span className="muted">Completed {formatReminderDate(reminder.completedAt)}</span>
          ) : null}
          {reminder.note ? (
            <Link to={`/notes/${reminder.note.id}`} className="reminder-row__note">
              <StickyNote size={14} aria-hidden="true" /> {reminder.note.title}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="reminder-row__actions">
        {!completed ? <SnoozeMenu reminder={reminder} onSnooze={onSnooze} busy={busy} /> : null}
        <button
          type="button"
          className="icon-button"
          aria-label={`Edit ${reminder.title}`}
          disabled={busy}
          onClick={() => onEdit(reminder)}
        >
          <Pencil size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button icon-button--danger"
          aria-label={`Delete ${reminder.title}`}
          disabled={busy}
          onClick={() => onDelete(reminder)}
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

function PreferenceToggle({ checked, onChange, label, description, disabled }) {
  return (
    <div className="pref-row">
      <div className="pref-row__copy">
        <p className="pref-row__title">{label}</p>
        <p className="pref-row__description">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`toggle${checked ? " toggle--on" : ""}`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle__thumb" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Reminders() {
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get("reminder");

  const [reminders, setReminders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const [actionError, setActionError] = useState("");
  const [tab, setTab] = useState("upcoming");
  const [busyId, setBusyId] = useState(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [preferences, setPreferences] = useState({ notificationsEnabled: true, notifyUpcoming: true });
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [prefsError, setPrefsError] = useState("");
  const [prefSaving, setPrefSaving] = useState(false);
  const [browserPermission, setBrowserPermission] = useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return window.Notification.permission;
  });

  const loadReminders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const list = await getReminders({ scope: "all" });
      setReminders(list);
      setError("");
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const loadSideData = useCallback(async () => {
    setPrefsLoading(true);
    const [notesResult, prefsResult] = await Promise.allSettled([getNotes(), getNotificationPreferences()]);
    if (notesResult.status === "fulfilled") setNotes(notesResult.value);
    if (prefsResult.status === "fulfilled") {
      setPreferences(prefsResult.value);
      setPrefsError("");
    } else {
      setPrefsError(apiErrorMessage(prefsResult.reason));
    }
    setPrefsLoading(false);
  }, []);

  useEffect(() => {
    loadReminders();
    loadSideData();
  }, [loadReminders, loadSideData]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 5000);
    return () => clearTimeout(timer);
  }, [flash]);

  const groups = useMemo(() => {
    const now = Date.now();
    const upcoming = [];
    const overdue = [];
    const completed = [];
    for (const reminder of reminders) {
      if (reminder.completedAt) completed.push(reminder);
      else if (new Date(reminder.remindAt).getTime() < now) overdue.push(reminder);
      else upcoming.push(reminder);
    }
    const byDue = (first, second) => new Date(first.remindAt) - new Date(second.remindAt);
    upcoming.sort(byDue);
    overdue.sort(byDue);
    completed.sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
    return { upcoming, overdue, completed };
  }, [reminders]);

  // Opening a notification jumps to the relevant tab and briefly highlights it.
  useEffect(() => {
    if (!highlightId || loading) return;
    const numericId = Number(highlightId);
    const target = reminders.find((reminder) => reminder.id === numericId);
    if (!target) return;
    if (target.completedAt) setTab("completed");
    else if (new Date(target.remindAt).getTime() < Date.now()) setTab("overdue");
    else setTab("upcoming");
    const timer = setTimeout(() => {
      document.getElementById(`reminder-${numericId}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);
    return () => clearTimeout(timer);
  }, [highlightId, loading, reminders]);

  const activeReminders = groups[tab] || [];
  const highlightedId = Number(highlightId) || null;

  async function handleToggleComplete(reminder, nextCompleted) {
    setBusyId(reminder.id);
    setActionError("");
    try {
      const data = await setReminderCompleted(reminder.id, nextCompleted);
      if (nextCompleted && data?.nextReminder) {
        setFlash(
          `Completed “${reminder.title}”. Next occurrence: ${formatReminderDate(data.nextReminder.remindAt)}.`,
        );
      } else if (nextCompleted) {
        setFlash(`Completed “${reminder.title}”.`);
      } else {
        setFlash(`Reopened “${reminder.title}”.`);
      }
      await loadReminders({ silent: true });
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSnooze(reminder, minutes) {
    setBusyId(reminder.id);
    setActionError("");
    try {
      const updated = await snoozeReminder(reminder.id, minutes);
      setFlash(`Snoozed “${reminder.title}” until ${formatReminderDate(updated.remindAt)}.`);
      await loadReminders({ silent: true });
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setActionError("");
    try {
      await deleteReminder(pendingDelete.id);
      setFlash(`Deleted “${pendingDelete.title}”.`);
      setPendingDelete(null);
      await loadReminders({ silent: true });
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  }

  function openCreate() {
    setEditingReminder(null);
    setDialogOpen(true);
  }

  function openEdit(reminder) {
    setEditingReminder(reminder);
    setDialogOpen(true);
  }

  async function handleSaved(saved) {
    setFlash(editingReminder ? `Updated “${saved.title}”.` : `Created “${saved.title}”.`);
    setEditingReminder(null);
    await loadReminders({ silent: true });
  }

  async function handlePreferenceChange(field, value) {
    setPrefSaving(true);
    setPrefsError("");
    try {
      const updated = await updateNotificationPreferences({ [field]: value });
      setPreferences(updated);
    } catch (requestError) {
      setPrefsError(apiErrorMessage(requestError));
    } finally {
      setPrefSaving(false);
    }
  }

  async function requestBrowserPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const permission = await window.Notification.requestPermission();
      setBrowserPermission(permission);
    } catch {
      setBrowserPermission("denied");
    }
  }

  const emptyCopy = {
    upcoming: {
      title: "Nothing scheduled ahead",
      body: "Create a reminder and it will show up here at the right time.",
    },
    overdue: {
      title: "You're all caught up",
      body: "No overdue reminders right now.",
    },
    completed: {
      title: "No completed reminders yet",
      body: "Completed reminders collect here so you can reopen one if needed.",
    },
  }[tab];

  return (
    <main className="page reminders-page">
      <header className="page__header">
        <div>
          <h1>Reminders</h1>
          <p className="muted">Plan what matters, link it to your notes, and let Notemind nudge you on time.</p>
        </div>
        <div className="page__actions">
          <Link to="/calendar" className="btn btn--ghost">
            <CalendarDays size={17} aria-hidden="true" /> Calendar
          </Link>
          <button type="button" className="btn btn--accent" onClick={openCreate}>
            <Plus size={17} aria-hidden="true" /> New reminder
          </button>
        </div>
      </header>

      {flash ? <Alert tone="success">{flash}</Alert> : null}
      {actionError ? <Alert tone="error">{actionError}</Alert> : null}

      <div className="reminders-layout">
        <section className="card reminders-main" aria-label="Reminder list">
          <div className="reminders-tabs" role="tablist" aria-label="Filter reminders">
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                id={`reminders-tab-${item.key}`}
                aria-selected={tab === item.key}
                aria-controls="reminders-panel"
                className={`reminders-tab${tab === item.key ? " reminders-tab--active" : ""}`}
                onClick={() => setTab(item.key)}
              >
                {item.label}
                <span className="reminders-tab__count">{groups[item.key].length}</span>
              </button>
            ))}
          </div>

          <div id="reminders-panel" role="tabpanel" aria-labelledby={`reminders-tab-${tab}`}>
            {loading ? (
              <div className="reminders-state">
                <Loader label="Loading reminders..." />
              </div>
            ) : error ? (
              <div className="reminders-state">
                <Alert tone="error">{error}</Alert>
                <button type="button" className="btn btn--ghost" onClick={() => loadReminders()}>
                  Try again
                </button>
              </div>
            ) : activeReminders.length === 0 ? (
              <div className="reminders-empty">
                <span className="reminders-empty__icon" aria-hidden="true">
                  {tab === "completed" ? <CheckCircle2 size={26} /> : <AlarmClock size={26} />}
                </span>
                <h2>{emptyCopy.title}</h2>
                <p className="muted">{emptyCopy.body}</p>
                {tab !== "completed" ? (
                  <button type="button" className="btn btn--accent" onClick={openCreate}>
                    <Plus size={16} aria-hidden="true" /> New reminder
                  </button>
                ) : null}
              </div>
            ) : (
              <ul className="reminder-list">
                {activeReminders.map((reminder) => (
                  <ReminderRow
                    key={reminder.id}
                    reminder={reminder}
                    highlighted={highlightedId === reminder.id}
                    busy={busyId === reminder.id || deleting}
                    onToggleComplete={handleToggleComplete}
                    onEdit={openEdit}
                    onDelete={setPendingDelete}
                    onSnooze={handleSnooze}
                  />
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="reminders-side">
          <section
            id="notification-preferences"
            className="card card__body reminders-prefs"
            aria-labelledby="notification-prefs-title"
          >
            <div className="reminders-prefs__heading">
              <span className="reminders-prefs__icon" aria-hidden="true">
                <Bell size={18} />
              </span>
              <div>
                <h2 id="notification-prefs-title">Notifications</h2>
                <p className="muted">Control how Notemind nudges you.</p>
              </div>
            </div>

            {prefsError ? <Alert tone="error">{prefsError}</Alert> : null}

            {prefsLoading ? (
              <p className="muted">Loading preferences…</p>
            ) : (
              <>
                <PreferenceToggle
                  checked={preferences.notificationsEnabled}
                  onChange={(value) => handlePreferenceChange("notificationsEnabled", value)}
                  label="In-app notifications"
                  description="Due and upcoming reminders appear in your notification inbox."
                  disabled={prefSaving}
                />
                <PreferenceToggle
                  checked={preferences.notifyUpcoming}
                  onChange={(value) => handlePreferenceChange("notifyUpcoming", value)}
                  label="Upcoming reminder alerts"
                  description="Get a heads-up 15 minutes before a reminder is due."
                  disabled={prefSaving || !preferences.notificationsEnabled}
                />
              </>
            )}

            <div className="reminders-prefs__browser">
              <div className="reminders-prefs__browser-head">
                <BellRing size={17} aria-hidden="true" />
                <p className="pref-row__title">Browser notifications</p>
                {browserPermission === "granted" ? <span className="status-pill status-pill--upcoming">On</span> : null}
              </div>
              {browserPermission === "granted" ? (
                <p className="pref-row__description">
                  Browser alerts are on while Notemind is open in this tab. Closed-app delivery is not enabled.
                </p>
              ) : browserPermission === "denied" ? (
                <p className="pref-row__description">
                  <BellOff size={14} aria-hidden="true" /> Blocked in your browser. Allow notifications for this site in
                  browser settings to turn them on.
                </p>
              ) : browserPermission === "unsupported" ? (
                <p className="pref-row__description">This browser does not support desktop notifications.</p>
              ) : (
                <>
                  <p className="pref-row__description">
                    Allow desktop alerts while this tab is open. They are only requested when you ask.
                  </p>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={requestBrowserPermission}>
                    Enable browser notifications
                  </button>
                </>
              )}
            </div>
          </section>

          <section className="card card__body reminders-tip">
            <h2>Stay in rhythm</h2>
            <p className="muted">
              Recurring reminders create their next occurrence when you complete the current one, so your series
              never doubles up.
            </p>
            <Link to="/productivity" className="inline-link">
              Open productivity overview
            </Link>
          </section>
        </aside>
      </div>

      <ReminderDialog
        open={dialogOpen}
        reminder={editingReminder}
        notes={notes}
        onClose={() => {
          setDialogOpen(false);
          setEditingReminder(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete reminder?"
        message={pendingDelete ? `“${pendingDelete.title}” will be removed. This cannot be undone.` : ""}
        confirmLabel="Delete reminder"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDelete}
      />
    </main>
  );
}
