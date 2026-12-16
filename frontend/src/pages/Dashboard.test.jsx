import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";

vi.mock("../api/notes.api", () => ({
  getNotes: vi.fn(),
  getNotesStats: vi.fn(),
  deleteNote: vi.fn(),
  setNotePinned: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, name: "Javeria Shahid Khan", email: "javeria@example.com" } }),
}));

import { getNotes, getNotesStats } from "../api/notes.api";

const NOTES = [
  {
    id: 1,
    title: "Alpha note",
    content: "<p>Body</p>",
    pinned: true,
    updatedAt: "2026-12-15T10:00:00.000Z",
  },
  {
    id: 2,
    title: "Beta note",
    content: "<p>More</p>",
    pinned: false,
    updatedAt: "2026-12-14T10:00:00.000Z",
  },
];

function renderDashboard() {
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>,
  );
}

function statValue(label) {
  return screen.getByText(label).closest(".stat-card").querySelector(".stat-card__value").textContent;
}

describe("Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getNotes.mockResolvedValue(NOTES);
    getNotesStats.mockResolvedValue({ total: 4, pinned: 1, thisWeek: 2 });
  });

  test("greets the user by first name and drops the email line", async () => {
    renderDashboard();

    expect(
      await screen.findByRole("heading", { level: 1, name: /Good (Morning|Afternoon|Evening), Javeria!/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Here's what's on your mind today.")).toBeInTheDocument();
    expect(screen.queryByText(/Signed in as/)).not.toBeInTheDocument();
  });

  test("shows Total Notes, Pinned and This Week from the stats endpoint", async () => {
    renderDashboard();

    await waitFor(() => expect(statValue("Total Notes")).toBe("4"));
    expect(statValue("Pinned")).toBe("1");
    expect(statValue("This Week")).toBe("2");
    expect(getNotesStats).toHaveBeenCalledTimes(1);
  });

  test("renders the category chips with All selected by default", async () => {
    renderDashboard();

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    for (const name of ["Personal", "Work", "Study", "Ideas"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
    }
    await waitFor(() => expect(getNotes).toHaveBeenCalledWith("", ""));
  });

  test("clicking a category chip reloads the list filtered by that category", async () => {
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    await user.click(screen.getByRole("button", { name: "Work" }));

    await waitFor(() => expect(getNotes).toHaveBeenCalledWith("", "Work"));
    expect(screen.getByRole("button", { name: "Work" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
  });

  test("keeps the notes list when the stats request fails", async () => {
    getNotesStats.mockRejectedValueOnce(new Error("stats unavailable"));

    renderDashboard();

    expect(await screen.findByText("Alpha note")).toBeInTheDocument();
    expect(statValue("Total Notes")).toBe("–");
    expect(statValue("Pinned")).toBe("–");
    expect(statValue("This Week")).toBe("–");
  });
});
