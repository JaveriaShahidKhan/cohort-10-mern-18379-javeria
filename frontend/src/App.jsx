import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [databaseUp, setDatabaseUp] = useState(null);

  const load = useCallback(async () => {
    try {
      const [tasksResponse, health] = await Promise.all([
        api.listTasks(),
        api.health(),
      ]);
      setTasks(tasksResponse.data);
      setDatabaseUp(health.database === "up");
      setError("");
    } catch (requestError) {
      setError(requestError.message);
      setDatabaseUp(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    try {
      await api.createTask(trimmed);
      setTitle("");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(task) {
    try {
      await api.toggleTask(task);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleDelete(task) {
    try {
      await api.deleteTask(task.id);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const completed = tasks.filter((task) => task.completed).length;

  return (
    <div className="page">
      <main className="card">
        <header className="header">
          <div>
            <p className="eyebrow">Cohort 10 · React + Node + MySQL</p>
            <h1>Task board</h1>
          </div>
          <span
            className={`pill ${databaseUp ? "pill-ok" : "pill-down"}`}
            data-testid="db-status"
          >
            <span className="dot" />
            {databaseUp === null
              ? "checking database"
              : databaseUp
                ? "database up"
                : "database down"}
          </span>
        </header>

        <form className="composer" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="new-task">
            New task
          </label>
          <input
            id="new-task"
            type="text"
            maxLength={120}
            placeholder="What needs doing?"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={saving}
          />
          <button type="submit" disabled={saving || title.trim().length === 0}>
            {saving ? "Adding…" : "Add task"}
          </button>
        </form>

        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        <section className="list" aria-busy={loading}>
          {loading ? (
            <p className="muted">Loading tasks…</p>
          ) : tasks.length === 0 ? (
            <p className="muted">No tasks yet — add the first one above.</p>
          ) : (
            <ul>
              {tasks.map((task) => (
                <li key={task.id} className={task.completed ? "done" : ""}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => handleToggle(task)}
                    />
                    <span>{task.title}</span>
                  </label>
                  <button
                    type="button"
                    className="delete"
                    aria-label={`Delete ${task.title}`}
                    onClick={() => handleDelete(task)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="footer">
          <span>
            {tasks.length} task{tasks.length === 1 ? "" : "s"} · {completed} done
          </span>
          <span>Served by nginx → Express → MySQL</span>
        </footer>
      </main>
    </div>
  );
}
