// Light/dark preference. With no stored value the app keeps following the OS
// (the original prefers-color-scheme tokens); toggling sets an explicit
// data-theme on <html> which the token overrides in settings.css honour.
const THEME_KEY = "notemind.theme";

function prefersDark() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false;
}

export function getStoredTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function getEffectiveTheme() {
  return getStoredTheme() ?? (prefersDark() ? "dark" : "light");
}

export function applyTheme(theme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export function setTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be unavailable; the choice still applies for this page view.
  }
  applyTheme(theme);
}

export function initTheme() {
  const stored = getStoredTheme();
  if (stored) applyTheme(stored);
}

export { THEME_KEY };
