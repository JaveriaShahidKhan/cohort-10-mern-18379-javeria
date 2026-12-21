import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { useNotifications } from "../context/NotificationsContext";
import { formatReminderDate } from "../utils/reminderDates";

function NotificationItem({ notification, onRead, onNavigate }) {
  const isReminder = Boolean(notification.reminderId);
  const label =
    notification.kind === "reminder_upcoming"
      ? "Upcoming"
      : notification.missed
        ? "Missed"
        : "Due";

  function handleClick() {
    onRead(notification.id);
    if (isReminder) {
      onNavigate(`/reminders?reminder=${notification.reminderId}`);
    }
  }

  return (
    <li>
      <button
        type="button"
        className={`notification-panel__item${notification.readAt ? "" : " notification-panel__item--unread"}`}
        onClick={handleClick}
      >
        <span className="notification-panel__dot" aria-hidden="true" />
        <span className="notification-panel__content">
          <span className="notification-panel__meta">
            <span className={`status-pill status-pill--${notification.kind === "reminder_upcoming" ? "upcoming" : notification.missed ? "overdue" : "due"}`}>
              {label}
            </span>
            <time dateTime={notification.createdAt}>{formatReminderDate(notification.createdAt)}</time>
          </span>
          <span className="notification-panel__title">{notification.title}</span>
          {notification.body ? <span className="notification-panel__body">{notification.body}</span> : null}
        </span>
      </button>
    </li>
  );
}

export default function NotificationBell({ className = "" }) {
  const { notifications, unreadCount, loading, error, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const navigate = useNavigate();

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

  function handleNavigate(path) {
    setOpen(false);
    navigate(path);
  }

  return (
    <div className={`notification-bell ${className}`.trim()} ref={wrapperRef}>
      <button
        type="button"
        className="notification-bell__trigger"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="notification-bell__badge" aria-hidden="true">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="notification-panel" role="dialog" aria-label="Notifications">
          <div className="notification-panel__header">
            <div>
              <p className="eyebrow">Inbox</p>
              <h2>Notifications</h2>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm notification-panel__read-all"
              onClick={markAllRead}
              disabled={unreadCount === 0}
            >
              <CheckCheck size={15} aria-hidden="true" />
              Mark all read
            </button>
          </div>

          {error ? <p className="alert alert--error notification-panel__state">{error}</p> : null}
          {loading ? (
            <p className="notification-panel__state muted">Loading notifications…</p>
          ) : notifications.length === 0 ? (
            <div className="notification-panel__empty">
              <Bell size={22} aria-hidden="true" />
              <p>No notifications yet.</p>
              <span className="muted">Due and upcoming reminders will appear here.</span>
            </div>
          ) : (
            <ul className="notification-panel__list">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onRead={markRead}
                  onNavigate={handleNavigate}
                />
              ))}
            </ul>
          )}

          <div className="notification-panel__footer">
            <Link to="/reminders#notification-preferences" onClick={() => setOpen(false)}>
              Notification preferences
            </Link>
            <span className="muted">In-app only while the API scheduler runs</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
