import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Plus, UserRound } from "lucide-react";
import api from "../api/axiosInstance";

const POLL_INTERVAL_MS = 60 * 1000;
const NOTIFICATION_LIMIT = 20;

function formatNotificationTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Shared top-right cluster used by the single authenticated layout.
//
// The task spec names the primary action "+ New task". No task or reminder
// system exists on this base (Reminders ships in the unmerged PR for Task 1),
// so the closest real creation flow is the existing note editor at /notes/new.
// It is labelled honestly as "New note" rather than pretending to create a
// task. The notification bell reads the existing /api/notifications contract;
// if that API is not deployed on this branch it says so instead of faking
// unread state.
export default function HeaderActions() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [panelError, setPanelError] = useState("");
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await api.get("/notifications", {
        params: { limit: NOTIFICATION_LIMIT },
      });
      const data = response.data?.data ?? {};
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(Number(data.unreadCount) || 0);
      setStatus("ready");
    } catch (error) {
      const code = error?.response?.status;
      if (code === 404) {
        setStatus("unavailable");
        setUnreadCount(0);
      } else {
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function refresh() {
      if (!active) return;
      await loadNotifications();
    }

    refresh();
    const timer = window.setInterval(refresh, POLL_INTERVAL_MS);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function togglePanel() {
    const next = !open;
    setOpen(next);
    setPanelError("");
    if (next) loadNotifications();
  }

  async function markAllRead() {
    if (busy || unreadCount === 0) return;
    setBusy(true);
    setPanelError("");
    try {
      await api.post("/notifications/read-all");
      const now = new Date().toISOString();
      setNotifications((items) => items.map((item) => (item.readAt ? item : { ...item, readAt: now })));
      setUnreadCount(0);
    } catch {
      setPanelError("Could not mark notifications as read. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function openNotification(notification) {
    setPanelError("");
    if (!notification.readAt && notification.id) {
      try {
        await api.patch(`/notifications/${notification.id}/read`);
        setNotifications((items) =>
          items.map((item) =>
            item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item,
          ),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Navigation still works even if marking read failed.
      }
    }

    if (notification.reminderId) {
      setOpen(false);
      navigate(`/reminders?reminder=${notification.reminderId}`);
    }
  }

  return (
    <div className="header-actions" role="group" aria-label="Quick actions">
      {/* Closest existing creation flow on this branch (see comment above). */}
      <NavLink
        to="/notes/new"
        className="btn btn--accent header-actions__cta"
        aria-label="New note"
        title="New note"
      >
        <Plus size={17} aria-hidden="true" />
        <span className="header-actions__cta-label">New note</span>
      </NavLink>

      <div className="header-actions__bell" ref={wrapperRef}>
        <button
          ref={triggerRef}
          type="button"
          className="icon-button header-actions__icon"
          aria-label="Notifications"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="header-notifications-panel"
          onClick={togglePanel}
        >
          <Bell size={19} aria-hidden="true" />
          {unreadCount > 0 ? (
            <span className="header-actions__badge" aria-hidden="true">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>

        {open ? (
          <div
            id="header-notifications-panel"
            className="notification-panel header-actions__panel"
            role="dialog"
            aria-label="Notifications"
          >
            <div className="notification-panel__head">
              <div>
                <p className="notification-panel__eyebrow">Inbox</p>
                <h2 className="notification-panel__title">Notifications</h2>
              </div>
              <button
                type="button"
                className="notification-panel__mark"
                onClick={markAllRead}
                disabled={busy || status !== "ready" || unreadCount === 0}
              >
                <CheckCheck size={15} aria-hidden="true" />
                Mark all read
              </button>
            </div>

            {panelError ? (
              <p className="notification-panel__state notification-panel__state--error" role="alert">
                {panelError}
              </p>
            ) : null}

            {status === "loading" ? (
              <p className="notification-panel__state">Checking for notifications…</p>
            ) : null}

            {status === "unavailable" ? (
              <p className="notification-panel__state">
                Notifications are not available on this deployment yet. Reminder alerts arrive with
                the reminders feature.
              </p>
            ) : null}

            {status === "error" ? (
              <div className="notification-panel__state">
                <p>Notifications could not be loaded.</p>
                <button type="button" className="btn btn--ghost btn--sm" onClick={loadNotifications}>
                  Try again
                </button>
              </div>
            ) : null}

            {status === "ready" && notifications.length === 0 ? (
              <p className="notification-panel__state">You&apos;re all caught up.</p>
            ) : null}

            {status === "ready" && notifications.length > 0 ? (
              <ul className="notification-panel__list">
                {notifications.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      className={`notification-panel__item${notification.readAt ? "" : " notification-panel__item--unread"}`}
                      onClick={() => openNotification(notification)}
                    >
                      <span className="notification-panel__dot" aria-hidden="true" />
                      <span className="notification-panel__copy">
                        <span className="notification-panel__item-title">
                          {notification.title || "Reminder"}
                        </span>
                        {notification.body ? (
                          <span className="notification-panel__body">{notification.body}</span>
                        ) : null}
                        <span className="notification-panel__time">
                          {formatNotificationTime(notification.createdAt)}
                          {notification.missed ? " · Missed" : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <p className="notification-panel__foot">
              Alerts are stored in Notemind. Browser desktop alerts are optional and only work while
              the app is open.
            </p>
          </div>
        ) : null}
      </div>

      <NavLink
        to="/profile"
        className={({ isActive }) =>
          `icon-button header-actions__icon header-actions__profile${isActive ? " header-actions__icon--active" : ""}`
        }
        aria-label="Account and preferences"
        title="Account and preferences"
      >
        <UserRound size={19} aria-hidden="true" />
      </NavLink>
    </div>
  );
}
