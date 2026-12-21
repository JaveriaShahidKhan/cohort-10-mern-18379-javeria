import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlarmClock,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ListTodo,
  Plus,
  Repeat,
  StickyNote,
} from "lucide-react";
import Alert from "../components/Alert";
import Loader from "../components/Loader";
import { apiErrorMessage } from "../api/axiosInstance";
import { getRemindersOverview } from "../api/reminders.api";
import { getNotesStats } from "../api/notes.api";
import {
  endOfDay,
  formatDayLabel,
  formatReminderTime,
  isReminderCompleted,
  isReminderOverdue,
  recurrenceLabel,
  shortRecurrenceLabel,
  startOfDay,
} from "../utils/reminderDates";

function MiniReminder({ reminder, showDate = false }) {
  const completed = isReminderCompleted(reminder);
  const overdue = isReminderOverdue(reminder);
  const status = completed ? "completed" : overdue ? "overdue" : "upcoming";
  const when = new Date(reminder.remindAt);
  const dateLabel = showDate ? `${formatDayLabel(when)} · ` : "";

  return (
    <li className={`mini-reminder mini-reminder--${status}`}>
      <span className={`event-dot event-dot--${status}`} aria-hidden="true" />
      <div className="mini-reminder__body">
        <Link to={`/reminders?reminder=${reminder.id}`} className="mini-reminder__title">
          {reminder.title}
        </Link>
        <div className="mini-reminder__meta">
          <span>
            <Clock3 size={13} aria-hidden="true" /> {dateLabel}
            {formatReminderTime(when)}
          </span>
          {reminder.recurrence && reminder.recurrence !== "none" ? (
            <span title={recurrenceLabel(reminder)}>
              <Repeat size={12} aria-hidden="true" /> {shortRecurrenceLabel(reminder)}
            </span>
          ) : null}
          {reminder.note ? (
            <Link to={`/notes/${reminder.note.id}`} className="mini-reminder__note">
              <StickyNote size={13} aria-hidden="true" /> {reminder.note.title}
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function ReminderSection({ title, icon: Icon, reminders, empty, showDate, tone, action }) {
  return (
    <section className={`card card__body productivity-section${tone ? ` productivity-section--${tone}` : ""}`}>
      <div className="productivity-section__head">
        <div className="productivity-section__title">
          <span className="productivity-section__icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <h2>{title}</h2>
          <span className="count-badge">{reminders.length}</span>
        </div>
        {action}
      </div>
      {reminders.length === 0 ? (
        <p className="muted productivity-section__empty">{empty}</p>
      ) : (
        <ul className="mini-reminder-list">
          {reminders.map((reminder) => (
            <MiniReminder key={reminder.id} reminder={reminder} showDate={showDate} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Productivity() {
  const [overview, setOverview] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const now = new Date();
    const from = startOfDay(now).toISOString();
    const to = endOfDay(now).toISOString();
    try {
      const [overviewResult, statsResult] = await Promise.allSettled([
        getRemindersOverview({ from, to }),
        getNotesStats(),
      ]);
      if (overviewResult.status === "rejected") throw overviewResult.reason;
      setOverview(overviewResult.value);
      setStats(statsResult.status === "fulfilled" ? statsResult.value : null);
      setError("");
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activityRows = useMemo(() => {
    if (!overview) return [];
    const activity = overview.dailyActivity || {};
    return [
      { label: "Reminders due today", value: activity.dueToday ?? 0 },
      { label: "Completed today", value: activity.completedToday ?? 0 },
      { label: "Created today", value: activity.createdToday ?? 0 },
      { label: "Open overdue", value: activity.overdue ?? 0 },
      { label: "Still upcoming", value: activity.upcoming ?? 0 },
      { label: "Notes in your workspace", value: stats?.total ?? "—" },
    ];
  }, [overview, stats]);

  const counts = overview?.counts || { today: 0, upcoming: 0, overdue: 0, completedToday: 0 };

  return (
    <main className="page productivity-page">
      <header className="page__header">
        <div>
          <h1>Productivity</h1>
          <p className="muted">A real-time view of what is due, done and coming up — straight from your reminders.</p>
        </div>
        <div className="page__actions">
          <Link to="/calendar" className="btn btn--ghost">
            <CalendarDays size={17} aria-hidden="true" /> Calendar
          </Link>
          <Link to="/reminders" className="btn btn--accent">
            <Plus size={17} aria-hidden="true" /> New reminder
          </Link>
        </div>
      </header>

      {loading ? (
        <div className="productivity-state">
          <Loader label="Loading your productivity overview..." />
        </div>
      ) : error ? (
        <div className="productivity-state">
          <Alert tone="error">{error}</Alert>
          <button type="button" className="btn btn--ghost" onClick={load}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <section className="stats-grid productivity-stats" aria-label="Reminder totals">
            <article className="stat-card">
              <span className="stat-card__label">Today</span>
              <span className="stat-card__value">{counts.today}</span>
            </article>
            <article className="stat-card">
              <span className="stat-card__label">Upcoming</span>
              <span className="stat-card__value">{counts.upcoming}</span>
            </article>
            <article className="stat-card">
              <span className="stat-card__label">Overdue</span>
              <span className="stat-card__value">{counts.overdue}</span>
            </article>
            <article className="stat-card">
              <span className="stat-card__label">Done today</span>
              <span className="stat-card__value">{counts.completedToday}</span>
            </article>
          </section>

          <div className="productivity-layout">
            <div className="productivity-column">
              <ReminderSection
                title="Today's reminders"
                icon={AlarmClock}
                reminders={overview?.today || []}
                empty="Nothing due today. Enjoy the breathing room."
                action={
                  <button type="button" className="btn btn--ghost btn--sm" onClick={load}>
                    Refresh
                  </button>
                }
              />

              <ReminderSection
                title="Upcoming schedule"
                icon={Clock3}
                reminders={overview?.upcomingSchedule || []}
                empty="No upcoming reminders scheduled yet."
                showDate
                action={
                  <Link to="/calendar" className="inline-link">
                    Open calendar
                  </Link>
                }
              />

              <div className="productivity-split">
                <ReminderSection
                  title="Overdue"
                  icon={AlertCircle}
                  reminders={overview?.overdue || []}
                  empty="Nothing overdue. Nice."
                  showDate
                  tone="overdue"
                />
                <ReminderSection
                  title="Recently completed"
                  icon={CheckCircle2}
                  reminders={overview?.completed || []}
                  empty="Completed reminders will show up here."
                  showDate
                  tone="completed"
                />
              </div>
            </div>

            <aside className="productivity-column productivity-column--side">
              <section className="card card__body productivity-activity" aria-labelledby="daily-activity-title">
                <div className="productivity-section__title">
                  <span className="productivity-section__icon" aria-hidden="true">
                    <Activity size={18} />
                  </span>
                  <h2 id="daily-activity-title">Daily activity</h2>
                </div>
                <p className="muted">Counted from your own reminders and notes for today.</p>
                <dl className="activity-list">
                  {activityRows.map((row) => (
                    <div key={row.label} className="activity-row">
                      <dt>{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="card card__body productivity-tip">
                <div className="productivity-section__title">
                  <span className="productivity-section__icon" aria-hidden="true">
                    <ListTodo size={18} />
                  </span>
                  <h2>Plan the next step</h2>
                </div>
                <p className="muted">
                  Turn a note into a reminder with a date, a repeat rule and a linked note so context is always one
                  click away.
                </p>
                <div className="productivity-tip__actions">
                  <Link to="/reminders" className="btn btn--accent btn--sm">
                    <Plus size={15} aria-hidden="true" /> Add reminder
                  </Link>
                  <Link to="/notes" className="btn btn--ghost btn--sm">
                    Browse notes
                  </Link>
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
