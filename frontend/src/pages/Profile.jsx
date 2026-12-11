import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import formatDate from "../utils/formatDate";

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <main className="page">
      <header className="page__header">
        <div>
          <h1>Profile</h1>
          <p className="muted">The details of the account you are signed in with.</p>
        </div>
        <Link className="btn btn--ghost" to="/">
          Back to your notes
        </Link>
      </header>

      <section className="card card__body profile">
        <dl className="profile__list">
          <div className="profile__row">
            <dt>Name</dt>
            <dd>{user?.name ?? "-"}</dd>
          </div>
          <div className="profile__row">
            <dt>Email</dt>
            <dd>{user?.email ?? "-"}</dd>
          </div>
          <div className="profile__row">
            <dt>Joined</dt>
            <dd>{formatDate(user?.createdAt) || "-"}</dd>
          </div>
        </dl>

        <div className="page__actions">
          <button type="button" className="btn btn--danger" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </section>
    </main>
  );
}
