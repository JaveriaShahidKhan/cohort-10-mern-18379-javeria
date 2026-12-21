import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";
import { getFirstName } from "../utils/greeting";

function initialFor(user) {
  return getFirstName(user).charAt(0).toUpperCase();
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);
  const focusOnOpen = useRef(false);

  function closeMenu({ restoreFocus = false } = {}) {
    setMenuOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }

  function toggleMenu(event) {
    if (menuOpen) {
      closeMenu();
      return;
    }
    // Keyboard activation (Enter/Space) has detail 0: move focus into the menu.
    focusOnOpen.current = event.detail === 0;
    setMenuOpen(true);
  }

  function handleLogout() {
    closeMenu();
    logout();
    navigate("/login", { replace: true });
  }

  // Close on outside pointerdown and on Escape while the menu is open.
  useEffect(() => {
    if (!menuOpen) return undefined;

    function handlePointerDown(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) closeMenu();
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu({ restoreFocus: true });
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  // Move focus into the menu when it was opened from the keyboard.
  useEffect(() => {
    if (menuOpen && focusOnOpen.current) {
      focusOnOpen.current = false;
      itemRefs.current[0]?.focus();
    }
  }, [menuOpen]);

  function handleMenuKeyDown(event) {
    const items = itemRefs.current.filter(Boolean);
    if (items.length === 0) return;

    if (event.key === "Tab") {
      closeMenu();
      return;
    }

    const current = items.indexOf(document.activeElement);
    let next;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;

    event.preventDefault();
    items[next]?.focus();
  }

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Link
          className="navbar__brand"
          to={user ? "/" : "/login"}
          aria-label={user ? "Notemind dashboard" : "Notemind sign in"}
        >
          <Logo variant="full" size={32} className="navbar__brand-full" />
          <Logo variant="icon" size={32} className="navbar__brand-icon" />
        </Link>

        <nav className="navbar__links" aria-label="Main">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "navbar__link navbar__link--active" : "navbar__link")}>
            Dashboard
          </NavLink>
        </nav>

        <div className="navbar__account">
          <span className="navbar__user" title={user?.email}>
            {user?.name ?? "Signed in"}
          </span>

          <div className="avatar-menu" ref={menuRef}>
            <button
              ref={buttonRef}
              type="button"
              className="avatar-menu__button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="account-menu"
              aria-label={`Account menu for ${user?.name ?? "user"}`}
              onClick={toggleMenu}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  focusOnOpen.current = true;
                  setMenuOpen(true);
                }
              }}
            >
              <span aria-hidden="true">{initialFor(user)}</span>
            </button>

            {menuOpen ? (
              <div
                id="account-menu"
                className="avatar-menu__dropdown"
                role="menu"
                aria-label="Account"
                onKeyDown={handleMenuKeyDown}
              >
                <Link
                  ref={(element) => {
                    itemRefs.current[0] = element;
                  }}
                  role="menuitem"
                  className="avatar-menu__item"
                  to="/profile"
                  onClick={() => closeMenu()}
                >
                  Profile
                </Link>
                <button
                  ref={(element) => {
                    itemRefs.current[1] = element;
                  }}
                  type="button"
                  role="menuitem"
                  className="avatar-menu__item avatar-menu__item--danger"
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
