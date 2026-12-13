import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Link className="navbar__brand" to="/">
          Notes
        </Link>

        <nav className="navbar__links" aria-label="Main">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "navbar__link navbar__link--active" : "navbar__link")}>
            Dashboard
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => (isActive ? "navbar__link navbar__link--active" : "navbar__link")}>
            Profile
          </NavLink>
        </nav>

        <div className="navbar__account">
          <span className="navbar__user" title={user?.email}>
            {user?.name ?? "Signed in"}
          </span>
          <button type="button" className="btn btn--ghost navbar__logout" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
