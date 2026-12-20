import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Menu } from "lucide-react";
import HeaderActions from "./HeaderActions";
import ThemeToggle from "./ThemeToggle";

// Single global top bar for every authenticated route. Profile adds the
// back-to-notes button and light/dark toggle; HeaderActions is always the same
// cluster (CTA, notifications, account) at the top-right. Auth pages are
// outside ProtectedLayout so they never render this header.
export default function AppHeader() {
  const { pathname } = useLocation();
  const isProfile = pathname === "/profile";

  function openNavigation() {
    window.dispatchEvent(new Event("app:open-navigation"));
  }

  return (
    <header className={`app-header${isProfile ? " app-header--profile" : ""}`}>
      <div className="app-header__left">
        <button
          type="button"
          className="icon-button app-header__menu"
          aria-label="Open navigation"
          onClick={openNavigation}
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <Link className="app-header__brand" to="/" aria-label="Notemind home">
          <span className="app-header__mark" aria-hidden="true">
            N
          </span>
          <span className="app-header__wordmark">Notemind</span>
        </Link>
      </div>

      <div className="app-header__right">
        {isProfile ? (
          <>
            <Link
              to="/"
              className="btn btn--ghost btn--sm app-header__back"
              aria-label="Back to notes"
              title="Back to notes"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span className="app-header__back-label">Back to notes</span>
            </Link>
            <ThemeToggle />
          </>
        ) : null}
        <HeaderActions />
      </div>
    </header>
  );
}
