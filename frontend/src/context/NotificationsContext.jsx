import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "../api/notifications.api";
import { apiErrorMessage } from "../api/axiosInstance";

const NotificationsContext = createContext(null);
const emptyNotifications = {
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: "",
  refresh: async () => null,
  markRead: async () => {},
  markAllRead: async () => {},
};
const POLL_INTERVAL_MS = 60 * 1000;

// One shared notification store for the whole authenticated shell. The bell in
// the sidebar and the one in the mobile header read the same state and trigger
// one poll, so opening both does not double the API traffic.
export function NotificationsProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const initialLoadRef = useRef(true);
  const seenBrowserIdsRef = useRef(new Set());

  const applyData = useCallback((data) => {
    const next = data?.notifications ?? [];
    setNotifications(next);
    setUnreadCount(Number(data?.unreadCount) || 0);

    // Desktop browser alerts are only shown for notifications that arrive while
    // this tab is open; existing unread rows never fire a Notification on load.
    if (typeof window !== "undefined" && "Notification" in window && window.Notification.permission === "granted") {
      if (initialLoadRef.current) {
        for (const item of next) seenBrowserIdsRef.current.add(item.id);
      } else {
        for (const item of next) {
          if (item.readAt || seenBrowserIdsRef.current.has(item.id)) continue;
          seenBrowserIdsRef.current.add(item.id);
          try {
            const browserNotification = new window.Notification(item.title || "Notemind reminder", {
              body: item.body || "You have a reminder.",
              tag: `notemind-notification-${item.id}`,
            });
            browserNotification.onclick = () => {
              window.focus();
              browserNotification.close();
            };
          } catch {
            // Some browsers reject constructing Notification outside a service
            // worker; the in-app bell still carries the reminder.
          }
        }
      }
    }
    initialLoadRef.current = false;
  }, []);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await getNotifications({ limit: 50 });
      applyData(data);
      setError("");
      return data;
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, [applyData]);

  useEffect(() => {
    let cancelled = false;
    async function load(silent = false) {
      if (!silent) setLoading(true);
      try {
        const data = await getNotifications({ limit: 50 });
        if (cancelled) return;
        applyData(data);
        setError("");
      } catch (requestError) {
        if (!cancelled) setError(apiErrorMessage(requestError));
      } finally {
        if (!cancelled && !silent) setLoading(false);
      }
    }
    load(false);
    const timer = setInterval(() => load(true), POLL_INTERVAL_MS);
    const onFocus = () => load(true);
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [applyData]);

  const markRead = useCallback(async (id) => {
    const existing = notifications.find((item) => item.id === id);
    if (!existing || existing.readAt) return;
    const now = new Date().toISOString();
    setNotifications((current) =>
      current.map((item) => (item.id === id ? { ...item, readAt: now } : item)),
    );
    setUnreadCount((count) => Math.max(0, count - 1));
    try {
      const updated = await markNotificationRead(id);
      setNotifications((current) =>
        current.map((item) => (item.id === id ? { ...item, ...updated } : item)),
      );
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
      refresh({ silent: true });
    }
  }, [notifications, refresh]);

  const markAllRead = useCallback(async () => {
    if (unreadCount === 0) return;
    const now = new Date().toISOString();
    const previous = notifications;
    setNotifications((current) => current.map((item) => (item.readAt ? item : { ...item, readAt: now })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch (requestError) {
      setNotifications(previous);
      setError(apiErrorMessage(requestError));
      refresh({ silent: true });
    }
  }, [notifications, refresh, unreadCount]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      error,
      refresh,
      markRead,
      markAllRead,
    }),
    [notifications, unreadCount, loading, error, refresh, markRead, markAllRead],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

// Components such as Sidebar are also rendered in isolated unit tests without
// the authenticated shell; they get an inert bell instead of crashing. The real
// app always mounts NotificationsProvider inside ProtectedLayout.
export function useNotifications() {
  return useContext(NotificationsContext) || emptyNotifications;
}
