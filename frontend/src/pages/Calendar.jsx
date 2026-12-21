import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  Repeat,
} from "lucide-react";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import ReminderDetail from "../components/ReminderDetail";
import ReminderDialog from "../components/ReminderDialog";
import { apiErrorMessage } from "../api/axiosInstance";
import { getNotes } from "../api/notes.api";
import { deleteReminder, getReminders, setReminderCompleted } from "../api/reminders.api";
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatLongDate,
  formatReminderTime,
  groupRemindersByDate,
  isReminderCompleted,
  isReminderOverdue,
  isSameDay,
  isSameMonth,
  isToday,
  monthGridDays,
  sortRemindersByTime,
  startOfDay,
  startOfWeek,
  toDateKey,
  weekDays,
} from "../utils/reminderDates";

const VIEW_OPTIONS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
];

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function statusOf(reminder) {
  if (isReminderCompleted(reminder)) return "completed";
  if (isReminderOverdue(reminder)) return "overdue";
  return "upcoming";
}

function eventLabel(reminder) {
  return `${formatReminderTime(reminder.remindAt)} ${reminder.title}`;
}

function EventButton({ reminder, onSelect, compact = false }) {
  const status = statusOf(reminder);
  return (
    <button
      type="button"
      className={`agenda-event agenda-event--${status}${compact ? " agenda-event--compact" : ""}`}
      onClick={() => onSelect(reminder.id)}
      aria-label={`${eventLabel(reminder)} (${status})`}
    >
      <span className="agenda-event__time">{formatReminderTime(reminder.remindAt)}</span>
      <span className="agenda-event__title">{reminder.title}</span>
      {reminder.recurrence && reminder.recurrence !== "none" && !compact ? (
        <Repeat size={12} aria-hidden="true" className="agenda-event__repeat" />
      ) : null}
      <span className={`event-dot event-dot--${status}`} aria-hidden="true" />
    </button>
  );
}

function createSeedDate(date) {
  const base = startOfDay(date);
  if (isSameDay(base, new Date())) {
    const nextHour = new Date(Date.now() + 60 * 60 * 1000);
    nextHour.setMinutes(0, 0, 0);
    return nextHour;
  }
  const morning = new Date(base);
  morning.setHours(9, 0, 0, 0);
  return morning;
}

export default function Calendar() {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [viewMode, setViewMode] = useState("month");
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches,
  );
  const [cursorDate, setCursorDate] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);
  const [reminders, setReminders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const [actionError, setActionError] = useState("");
  const [detailReminderId, setDetailReminderId] = useState(null);
  const [busyDetail, setBusyDetail] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);
  const [initialDate, setInitialDate] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const gridRef = useRef(null);
  const pendingFocusKeyRef = useRef(null);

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

  useEffect(() => {
    loadReminders();
    getNotes()
      .then(setNotes)
      .catch(() => setNotes([]));
  }, [loadReminders]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const handleChange = (event) => setIsMobile(event.matches);
    media.addEventListener?.("change", handleChange);
    return () => media.removeEventListener?.("change", handleChange);
  }, []);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), 5000);
    return () => clearTimeout(timer);
  }, [flash]);

  const grouped = useMemo(() => groupRemindersByDate(reminders), [reminders]);
  const monthDays = useMemo(() => monthGridDays(cursorDate), [cursorDate]);
  const currentWeekDays = useMemo(() => weekDays(cursorDate), [cursorDate]);
  const selectedEvents = grouped.get(toDateKey(selectedDate)) || [];
  const dayViewEvents = grouped.get(toDateKey(cursorDate)) || [];
  const detailReminder = detailReminderId
    ? reminders.find((reminder) => reminder.id === detailReminderId) || null
    : null;

  const mobileAgendaDays = useMemo(
    () => weekDays(selectedDate).map((day) => ({ day, events: grouped.get(toDateKey(day)) || [] })),
    [grouped, selectedDate],
  );

  const periodLabel = useMemo(() => {
    const weekLabel = (date) => {
      const days = weekDays(date);
      const start = days[0];
      const end = days[6];
      const startLabel = start.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const endLabel = end.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: start.getFullYear() !== end.getFullYear() ? "numeric" : undefined,
      });
      return `${startLabel} – ${endLabel}, ${end.getFullYear()}`;
    };

    if (isMobile) return weekLabel(selectedDate);
    if (viewMode === "month") {
      return cursorDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    }
    if (viewMode === "week") return weekLabel(cursorDate);
    return formatLongDate(cursorDate);
  }, [viewMode, cursorDate, selectedDate, isMobile]);

  const navUnitLabel = isMobile ? "week" : viewMode === "month" ? "month" : viewMode === "week" ? "week" : "day";

  function movePeriod(direction) {
    const base = isMobile ? selectedDate : cursorDate;
    const next = isMobile
      ? addDays(base, direction * 7)
      : viewMode === "month"
        ? addMonths(cursorDate, direction)
        : viewMode === "week"
          ? addDays(cursorDate, direction * 7)
          : addDays(cursorDate, direction);
    setCursorDate(next);
    setSelectedDate(next);
  }

  function goToday() {
    setCursorDate(today);
    setSelectedDate(today);
  }

  function chooseView(nextView) {
    setViewMode(nextView);
    setCursorDate(selectedDate);
  }

  function selectDay(day, { focus = false } = {}) {
    const normalized = startOfDay(day);
    setSelectedDate(normalized);
    setCursorDate((current) => (isSameMonth(current, normalized) ? current : normalized));
    if (focus) pendingFocusKeyRef.current = toDateKey(normalized);
  }

  useEffect(() => {
    if (!pendingFocusKeyRef.current) return;
    const key = pendingFocusKeyRef.current;
    pendingFocusKeyRef.current = null;
    const frame = requestAnimationFrame(() => {
      gridRef.current?.querySelector(`button[data-date="${key}"]`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedDate, cursorDate]);

  function handleGridKeyDown(event) {
    const moves = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (event.key in moves) {
      event.preventDefault();
      const next = addDays(selectedDate, moves[event.key]);
      selectDay(next, { focus: true });
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      selectDay(startOfWeek(selectedDate), { focus: true });
    } else if (event.key === "End") {
      event.preventDefault();
      selectDay(addDays(startOfWeek(selectedDate), 6), { focus: true });
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      selectDay(addMonths(selectedDate, event.key === "PageUp" ? -1 : 1), { focus: true });
    }
  }

  function openCreate(day = selectedDate) {
    setEditingReminder(null);
    setInitialDate(createSeedDate(day));
    setDialogOpen(true);
  }

  function openEdit(reminder) {
    setEditingReminder(reminder);
    setInitialDate(null);
    setDialogOpen(true);
    setDetailReminderId(null);
  }

  async function handleSaved(saved) {
    setFlash(editingReminder ? `Updated “${saved.title}”.` : `Created “${saved.title}”.`);
    setEditingReminder(null);
    await loadReminders({ silent: true });
  }

  async function toggleDetailComplete() {
    if (!detailReminder) return;
    setBusyDetail(true);
    setActionError("");
    try {
      const nextCompleted = !detailReminder.completedAt;
      const data = await setReminderCompleted(detailReminder.id, nextCompleted);
      if (nextCompleted && data?.nextReminder) {
        setFlash(`Completed. Next occurrence: ${data.nextReminder.remindAt ? formatDayLabel(data.nextReminder.remindAt) : ""}.`);
      }
      await loadReminders({ silent: true });
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setBusyDetail(false);
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setActionError("");
    try {
      await deleteReminder(pendingDelete.id);
      setFlash(`Deleted “${pendingDelete.title}”.`);
      if (detailReminderId === pendingDelete.id) setDetailReminderId(null);
      setPendingDelete(null);
      await loadReminders({ silent: true });
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  }

  function renderDayCell(day) {
    const key = toDateKey(day);
    const events = grouped.get(key) || [];
    const selected = isSameDay(day, selectedDate);
    const outside = !isSameMonth(day, cursorDate);
    const counts = events.reduce(
      (acc, reminder) => {
        acc[statusOf(reminder)] += 1;
        return acc;
      },
      { upcoming: 0, overdue: 0, completed: 0 },
    );
    const statuses = ["overdue", "upcoming", "completed"].filter((status) => counts[status] > 0);
    const label = `${formatLongDate(day)}${events.length ? `, ${events.length} reminder${events.length === 1 ? "" : "s"}` : ""}`;

    return (
      <button
        key={key}
        type="button"
        data-date={key}
        className={`cal-day${outside ? " cal-day--outside" : ""}${selected ? " cal-day--selected" : ""}${isToday(day) ? " cal-day--today" : ""}`}
        aria-label={label}
        aria-pressed={selected}
        tabIndex={selected ? 0 : -1}
        onClick={() => selectDay(day)}
      >
        <span className="cal-day__num">{day.getDate()}</span>
        {events.length > 0 ? (
          <span className="cal-day__indicators" aria-hidden="true">
            {statuses.map((status) => (
              <span key={status} className={`event-dot event-dot--${status}`} />
            ))}
            {events.length > 1 ? <span className="cal-day__count">{events.length}</span> : null}
          </span>
        ) : null}
      </button>
    );
  }

  function renderEventList(events, { emptyText = "No reminders on this day." } = {}) {
    if (events.length === 0) return <p className="calendar-empty-day muted">{emptyText}</p>;
    return (
      <ul className="agenda-list">
        {sortRemindersByTime(events).map((reminder) => (
          <li key={reminder.id}>
            <EventButton reminder={reminder} onSelect={setDetailReminderId} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <main className="page calendar-page">
      <header className="page__header">
        <div>
          <h1>Calendar</h1>
          <p className="muted">See your reminders across the month, week and day — then plan the next thing.</p>
        </div>
        <div className="page__actions">
          <Link to="/reminders" className="btn btn--ghost">
            <Clock3 size={17} aria-hidden="true" /> Reminders
          </Link>
          <button type="button" className="btn btn--accent" onClick={() => openCreate(selectedDate)}>
            <Plus size={17} aria-hidden="true" /> New reminder
          </button>
        </div>
      </header>

      {flash ? <Alert tone="success">{flash}</Alert> : null}
      {actionError ? <Alert tone="error">{actionError}</Alert> : null}

      <div className="calendar-layout">
        <section className="card calendar-main" aria-label="Calendar">
          <div className="calendar-toolbar">
            <div className="calendar-toolbar__nav">
              <button
                type="button"
                className="icon-button"
                aria-label={`Previous ${navUnitLabel}`}
                onClick={() => movePeriod(-1)}
              >
                <ChevronLeft size={19} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={goToday}>
                Today
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Next ${navUnitLabel}`}
                onClick={() => movePeriod(1)}
              >
                <ChevronRight size={19} aria-hidden="true" />
              </button>
            </div>
            <h2 className="calendar-toolbar__label" aria-live="polite">
              {periodLabel}
            </h2>
            {!isMobile ? (
              <div className="view-toggle calendar-view-toggle" role="group" aria-label="Calendar view">
                {VIEW_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`view-toggle__btn${viewMode === option.value ? " view-toggle__btn--active" : ""}`}
                    aria-pressed={viewMode === option.value}
                    onClick={() => chooseView(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {loading ? (
            <div className="calendar-state">
              <Loader label="Loading calendar..." />
            </div>
          ) : error ? (
            <div className="calendar-state">
              <Alert tone="error">{error}</Alert>
              <button type="button" className="btn btn--ghost" onClick={() => loadReminders()}>
                Try again
              </button>
            </div>
          ) : (
            <>
              {/* Desktop views */}
              <div className="calendar-desktop">
                {viewMode === "month" ? (
                  <div className="calendar-month">
                    <div className="calendar-weekdays" aria-hidden="true">
                      {WEEKDAY_LABELS.map((label) => (
                        <span key={label}>{label}</span>
                      ))}
                    </div>
                    <div
                      ref={gridRef}
                      className="calendar-grid"
                      role="group"
                      aria-label="Month days"
                      onKeyDown={handleGridKeyDown}
                    >
                      {monthDays.map(renderDayCell)}
                    </div>
                  </div>
                ) : null}

                {viewMode === "week" ? (
                  <div className="calendar-week" role="group" aria-label="Week days">
                    {currentWeekDays.map((day) => {
                      const events = grouped.get(toDateKey(day)) || [];
                      return (
                        <div
                          key={toDateKey(day)}
                          className={`calendar-week__col${isSameDay(day, selectedDate) ? " calendar-week__col--selected" : ""}${isToday(day) ? " calendar-week__col--today" : ""}`}
                        >
                          <button
                            type="button"
                            className="calendar-week__day"
                            onClick={() => selectDay(day)}
                            aria-pressed={isSameDay(day, selectedDate)}
                          >
                            <span>{day.toLocaleDateString(undefined, { weekday: "short" })}</span>
                            <strong>{day.getDate()}</strong>
                          </button>
                          <div className="calendar-week__events">
                            {events.length === 0 ? (
                              <span className="calendar-week__empty muted">—</span>
                            ) : (
                              sortRemindersByTime(events).map((reminder) => (
                                <EventButton
                                  key={reminder.id}
                                  reminder={reminder}
                                  onSelect={setDetailReminderId}
                                  compact
                                />
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {viewMode === "day" ? (
                  <div className="calendar-day-view">
                    <div className="calendar-day-view__head">
                      <div>
                        <p className="eyebrow">Daily agenda</p>
                        <h3>{formatLongDate(cursorDate)}</h3>
                      </div>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => openCreate(cursorDate)}>
                        <Plus size={15} aria-hidden="true" /> Add on this day
                      </button>
                    </div>
                    {renderEventList(dayViewEvents)}
                  </div>
                ) : null}
              </div>

              {/* Compact agenda for mobile */}
              <div className="calendar-mobile" aria-label="Agenda">
                <div className="calendar-mobile__head">
                  <h3>Your week</h3>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => openCreate(selectedDate)}>
                    <Plus size={15} aria-hidden="true" /> Add
                  </button>
                </div>
                {mobileAgendaDays.map(({ day, events }) => (
                  <section
                    key={toDateKey(day)}
                    className={`calendar-mobile__day${isSameDay(day, selectedDate) ? " calendar-mobile__day--selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="calendar-mobile__date"
                      onClick={() => selectDay(day)}
                      aria-pressed={isSameDay(day, selectedDate)}
                    >
                      <span>{isToday(day) ? "Today" : day.toLocaleDateString(undefined, { weekday: "short" })}</span>
                      <strong>{formatDayLabel(day)}</strong>
                    </button>
                    {events.length === 0 ? (
                      <p className="calendar-mobile__empty muted">No reminders</p>
                    ) : (
                      renderEventList(events)
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
        </section>

        <aside className="calendar-sidebar">
          <section className="card card__body selected-day-card" aria-label="Selected day">
            <div className="selected-day-card__head">
              <div>
                <p className="eyebrow">Selected day</p>
                <h2>{formatLongDate(selectedDate)}</h2>
              </div>
              <span className="count-badge">{selectedEvents.length}</span>
            </div>
            <button type="button" className="btn btn--accent btn--sm" onClick={() => openCreate(selectedDate)}>
              <Plus size={15} aria-hidden="true" /> New reminder on this date
            </button>
            {renderEventList(selectedEvents, { emptyText: "Nothing planned yet. Add a reminder for this day." })}
          </section>

          {detailReminder ? (
            <ReminderDetail
              reminder={detailReminder}
              busy={busyDetail || deleting}
              onClose={() => setDetailReminderId(null)}
              onEdit={() => openEdit(detailReminder)}
              onToggleComplete={toggleDetailComplete}
              onDelete={() => setPendingDelete(detailReminder)}
            />
          ) : (
            <section className="card card__body calendar-legend" aria-label="Calendar legend">
              <h2>How to read the dots</h2>
              <ul className="calendar-legend__list">
                <li><span className="event-dot event-dot--upcoming" aria-hidden="true" /> Upcoming</li>
                <li><span className="event-dot event-dot--overdue" aria-hidden="true" /> Overdue</li>
                <li><span className="event-dot event-dot--completed" aria-hidden="true" /> Completed</li>
              </ul>
              <p className="muted">Click any reminder for its details, linked note, and quick actions.</p>
            </section>
          )}
        </aside>
      </div>

      <ReminderDialog
        open={dialogOpen}
        reminder={editingReminder}
        initialDate={initialDate}
        notes={notes}
        onClose={() => {
          setDialogOpen(false);
          setEditingReminder(null);
          setInitialDate(null);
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
