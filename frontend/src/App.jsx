import { useEffect, useState } from "react";

// Phase 1 placeholder. Phase 6 replaces this with the router and the real pages.
export default function App() {
  const [health, setHealth] = useState("checking...");

  useEffect(() => {
    let cancelled = false;

    fetch("/api/health")
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled) setHealth(body.message ?? "ok");
      })
      .catch(() => {
        if (!cancelled) setHealth("API not reachable");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="app">
      <h1>Notes App</h1>
      <p>
        Project setup complete. API health: <strong>{health}</strong>
      </p>
    </main>
  );
}
