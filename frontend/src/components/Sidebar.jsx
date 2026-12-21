import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Archive,
  Bell,
  CalendarDays,
  Clock3,
  FileText,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "./NotificationBell";
import Logo from "./Logo";

const SIDEBAR_STORAGE_KEY = "notes.sidebar.collapsed";
const ICON_SIZE = 19;

const MAIN_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/notes", label: "All Notes", icon: FileText },
  { to: "/favorites", label: "Favorites", icon: Star, end: true },
  { to: "/recent", label: "Recent", icon: Clock3, end: true },
];

const ORGANIZATION_ITEMS = [
  { to: "/tags", label: "Tags", icon: Tag, end: true },
  { to: "/archive", label: "Archive", icon: Archive, end: true },
  { to: "/trash", label: "Trash", icon: Trash2, end: true },
];

const PRODUCTIVITY_ITEMS = [
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/reminders", label: "Reminders", icon: Bell },
  { to: "/productivity", label: "Productivity", icon: ListTodo },
  { label: "AI Assistant", icon: Sparkles, soon: true },
];

function readCollapsedPreference() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function persistCollapsedPreference(value) {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(value));
  } catch {
    // Storage can be unavailable (private mode); the sidebar still works for the session.
  }
}

function getInitials(user) {
  const name = user?.name?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }

  const email = user?.email?.trim();
  return email ? email.charAt(0).toUpperCase() : "?";
}

function Tooltip({ children }) {
  return (
    <span className="sidebar__tooltip" role="tooltip">
      {children}
    </span>
  );
}

function SidebarLink({ to, icon: Icon, label, end = false, collapsed, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `sidebar__item${isActive ? " sidebar__item--active" : ""}`}
      aria-label={label}
      title={collapsed ? label : undefined}
      onClick={() => onNavigate?.()}
    >
      <Icon size={ICON_SIZE} className="sidebar__icon" aria-hidden="true" />
      <span className="sidebar__label">{label}</span>
      {collapsed ? <Tooltip>{label}</Tooltip> : null}
    </NavLink>
  );
}

// Destinations that do not exist yet are shown as visibly disabled "coming soon"
// items instead of links that would lead nowhere.
function SidebarSoon({ icon: Icon, label, collapsed }) {
  return (
    <span
      className="sidebar__item sidebar__item--soon"
      aria-disabled="true"
      aria-label={`${label} (coming soon)`}
      title={collapsed ? `${label} — coming soon` : undefined}
    >
      <Icon size={ICON_SIZE} className="sidebar__icon" aria-hidden="true" />
      <span className="sidebar__label">{label}</span>
      <span className="sidebar__badge">Soon</span>
      {collapsed ? <Tooltip>{label} — coming soon</Tooltip> : null}
    </span>
  );
}

function SidebarBody({ user, collapsed, onNavigate, onLogout }) {
  return (
    <>
      <Link
        to="/notes/new"
        className="btn btn--accent sidebar__new-note"
        aria-label="New Note"
        title={collapsed ? "New Note" : undefined}
        onClick={() => onNavigate?.()}
      >
        <Plus size={18} aria-hidden="true" />
        <span className="sidebar__label">New Note</span>
        {collapsed ? <Tooltip>New Note</Tooltip> : null}
      </Link>

      <div className="sidebar__scroll">
        <nav className="sidebar__section" aria-label="Main navigation">
          <p className="sidebar__heading">Main</p>
          {MAIN_ITEMS.map((item) =>
            item.soon ? (
              <SidebarSoon key={item.label} icon={item.icon} label={item.label} collapsed={collapsed} />
            ) : (
              <SidebarLink
                key={item.label}
                to={item.to}
                end={item.end}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ),
          )}
        </nav>

        <nav className="sidebar__section" aria-label="Organization">
          <p className="sidebar__heading">Organization</p>
          {ORGANIZATION_ITEMS.map((item) => (
            <SidebarLink
              key={item.label}
              to={item.to}
              end={item.end}
              icon={item.icon}
              label={item.label}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </nav>

        <nav className="sidebar__section" aria-label="AI and productivity">
          <p className="sidebar__heading">AI &amp; Productivity</p>
          {PRODUCTIVITY_ITEMS.map((item) =>
            item.soon ? (
              <SidebarSoon key={item.label} icon={item.icon} label={item.label} collapsed={collapsed} />
            ) : (
              <SidebarLink
                key={item.label}
                to={item.to}
                end
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ),
          )}
        </nav>
      </div>

      <section className="sidebar__account" aria-label="Account">
        <div className="sidebar__user" title={user?.email ?? user?.name ?? undefined}>
          <span className="sidebar__avatar" aria-hidden="true">
            {getInitials(user)}
          </span>
          <span className="sidebar__user-meta">
            <span className="sidebar__user-name">{user?.name || "Signed in"}</span>
            {user?.email ? <span className="sidebar__user-email">{user.email}</span> : null}
          </span>
        </div>

        <nav className="sidebar__section sidebar__section--account" aria-label="Account navigation">
          <SidebarLink
            to="/profile"
            end
            icon={UserRound}
            label="Profile"
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
          <SidebarSoon icon={Settings} label="Settings" collapsed={collapsed} />
          <button
            type="button"
            className="sidebar__item sidebar__item--logout"
            aria-label="Log out"
            title={collapsed ? "Log out" : undefined}
            onClick={onLogout}
          >
            <LogOut size={ICON_SIZE} className="sidebar__icon" aria-hidden="true" />
            <span className="sidebar__label">Log out</span>
            {collapsed ? <Tooltip>Log out</Tooltip> : null}
          </button>
        </nav>
      </section>
    </>
  );
}

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const hamburgerRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    persistCollapsedPreference(collapsed);
  }, [collapsed]);

  // The global AppHeader owns the visible mobile hamburger; it asks the sidebar
  // to open its drawer through this app-level event so state stays in one place.
  useEffect(() => {
    function openDrawer() {
      setDrawerOpen(true);
    }
    window.addEventListener("app:open-navigation", openDrawer);
    return () => window.removeEventListener("app:open-navigation", openDrawer);
  }, []);

  // Mobile drawer: lock background scrolling, move focus inside, close on
  // Escape, keep Tab inside the panel, and restore focus when it closes.
  useEffect(() => {
    if (!drawerOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const panel = drawerRef.current;
      if (!panel) return;

      const focusable = Array.from(
        panel.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [drawerOpen]);

  function handleLogout() {
    setDrawerOpen(false);
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <header className="mobile-header">
        <button
          ref={hamburgerRef}
          type="button"
          className="mobile-header__toggle"
          aria-label="Open navigation"
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar-drawer"
          onClick={() => setDrawerOpen(true)}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <Link className="mobile-header__brand" to="/" aria-label="Notemind dashboard">
          <Logo variant="icon" size={32} />
        </Link>
        <NotificationBell className="mobile-header__bell" />
      </header>

      <aside
        id="app-sidebar"
        className={`sidebar${collapsed ? " sidebar--collapsed" : ""}`}
        aria-label="Sidebar navigation"
      >
        <div className="sidebar__top">
          <Link className="sidebar__brand" to="/" aria-label="Notemind dashboard">
            <Logo variant="full" size={30} className="sidebar__brand-full" />
            <Logo variant="icon" size={30} className="sidebar__brand-icon-only" />
          </Link>
          <div className="sidebar__top-actions">
            <NotificationBell />
            <button
              type="button"
              className="sidebar__collapse"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              aria-controls="app-sidebar"
              onClick={() => setCollapsed((current) => !current)}
            >
              {collapsed ? (
                <PanelLeftOpen size={19} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={19} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <SidebarBody user={user} collapsed={collapsed} onNavigate={undefined} onLogout={handleLogout} />
      </aside>

      {drawerOpen ? (
        <>
          <div
            className="sidebar-backdrop"
            role="presentation"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            ref={drawerRef}
            id="app-sidebar-drawer"
            className="sidebar sidebar--drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            tabIndex={-1}
          >
            <div className="sidebar__top">
              <Link
                className="sidebar__brand"
                to="/"
                aria-label="Notemind dashboard"
                onClick={() => setDrawerOpen(false)}
              >
                <Logo variant="full" size={30} className="sidebar__brand-full" />
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                className="sidebar__collapse"
                aria-label="Close navigation"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <SidebarBody
              user={user}
              collapsed={false}
              onNavigate={() => setDrawerOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </>
      ) : null}
    </>
  );
}
