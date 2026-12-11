import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App.jsx";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true, message: "OK" }) }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  test("renders the project title and the API health it fetched", async () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Notes App" })).toBeInTheDocument();
    expect(await screen.findByText("OK")).toBeInTheDocument();
  });
});
