import Loader from "../components/Loader";
import { useAuth } from "../context/AuthContext";

// Placeholder for phase 6: the notes list, cards and editor arrive next.
export default function Dashboard() {
  const { user, loading } = useAuth();

  if (loading) return <Loader label="Loading your notes..." />;

  return (
    <main className="page">
      <header className="page__header">
        <div>
          <h1>Your notes</h1>
          <p className="muted">Signed in as {user?.email}</p>
        </div>
      </header>

      <section className="card empty">
        <h2>The dashboard arrives in the next phase</h2>
        <p className="muted">
          Sign-in works end to end. Creating, editing and deleting notes is the next pull request in
          this stack.
        </p>
      </section>
    </main>
  );
}
