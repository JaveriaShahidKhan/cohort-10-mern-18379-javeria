import { Link } from "react-router-dom";
import Logo from "../components/Logo";

export default function NotFound() {
  return (
    <main className="auth">
      <section className="card auth__card not-found">
        <div className="auth__logo">
          <Logo variant="icon" size={72} />
        </div>
        <h1>Page not found</h1>
        <p className="muted">The page you asked for does not exist.</p>
        <Link className="btn btn--primary btn--block" to="/">
          Back to your notes
        </Link>
      </section>
    </main>
  );
}
