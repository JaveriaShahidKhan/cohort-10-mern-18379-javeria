import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { applyTheme, getEffectiveTheme, initTheme, setTheme, THEME_KEY } from "./theme";

describe("theme preference", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the stored theme when present", () => {
    localStorage.setItem(THEME_KEY, "dark");
    initTheme();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(getEffectiveTheme()).toBe("dark");
  });

  it("follows the OS when no explicit theme is stored", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(getEffectiveTheme()).toBe("dark");
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("persists an explicit theme and applies it to the document", () => {
    setTheme("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
