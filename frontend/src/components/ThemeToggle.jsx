import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { getEffectiveTheme, setTheme } from "../utils/theme";

// Compact icon toggle used in the Profile top bar. The action is explicit and
// persisted; choosing a mode overrides the system preference from then on.
export default function ThemeToggle({ className = "" }) {
  const [theme, setThemeState] = useState(getEffectiveTheme);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  }

  const nextLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      className={`icon-button theme-toggle ${className}`.trim()}
      aria-label={nextLabel}
      title={nextLabel}
      onClick={toggle}
    >
      {theme === "dark" ? (
        <Sun size={18} aria-hidden="true" />
      ) : (
        <Moon size={18} aria-hidden="true" />
      )}
    </button>
  );
}
