import { act } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";

vi.mock("../api/notes.api", () => ({
  getNotes: vi.fn(),
  getNotesStats: vi.fn(),
  trashNote: vi.fn(),
  setNoteArchived: vi.fn(),
  setNotePinned: vi.fn(),
  setNoteFavorite: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, name: "Javeria Shahid Khan", email: "javeria@example.com" } }),
}));

import { getNotes, getNotesStats, setNoteArchived, setNoteFavorite, trashNote } from "../api/notes.api";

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

function renderDashboard(entries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={entries}>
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
    trashNote.mockResolvedValue({ id: 1 });
    setNoteArchived.mockResolvedValue({ id: 1, archivedAt: "2026-12-20T10:00:00.000Z" });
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

  test("passes the active category to the New note link", async () => {
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    expect(screen.getByRole("link", { name: "New note" })).toHaveAttribute("href", "/notes/new");

    await user.click(screen.getByRole("button", { name: "Work" }));
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "New note" })).toHaveAttribute(
        "href",
        "/notes/new?category=Work",
      ),
    );
  });

  test("shows an error with a retry action when statistics fail and keeps the notes list", async () => {
    getNotesStats.mockRejectedValueOnce(new Error("stats unavailable"));
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText("Alpha note")).toBeInTheDocument();
    const stats = screen.getByRole("region", { name: "Note statistics" });
    expect(within(stats).getByText("Could not load your note statistics.")).toBeInTheDocument();
    expect(screen.queryByText("Total Notes")).not.toBeInTheDocument();

    await user.click(within(stats).getByRole("button", { name: "Try again loading statistics" }));
    await waitFor(() => expect(statValue("Total Notes")).toBe("4"));
  });

  test("shows Clear search while a search is active and resets the query", async () => {
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    const searchBox = screen.getByRole("searchbox", { name: "Search notes" });
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

    await user.type(searchBox, "alpha");
    expect(screen.getByRole("button", { name: "Clear search" })).toBeInTheDocument();
    await waitFor(() => expect(getNotes).toHaveBeenCalledWith("alpha", ""), { timeout: 2000 });

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    await waitFor(() => expect(getNotes).toHaveBeenLastCalledWith("", ""));
    expect(searchBox).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  });

  test("keeps the New note action and offers Clear search when a search has no results", async () => {
    getNotes.mockResolvedValueOnce(NOTES);
    getNotes.mockResolvedValueOnce([]);
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "zzz");

    const heading = await screen.findByRole("heading", { name: "No notes match that search" });
    const empty = heading.closest("section");
    expect(within(empty).getByRole("link", { name: "New note" })).toHaveAttribute("href", "/notes/new");
    expect(within(empty).getByRole("button", { name: "Clear search" })).toBeInTheDocument();
  });

  test("explains empty search results inside a category and links to a new note in that category", async () => {
    getNotes.mockResolvedValueOnce(NOTES);
    getNotes.mockResolvedValue([]);
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    await user.click(screen.getByRole("button", { name: "Work" }));

    const categoryHeading = await screen.findByRole("heading", { name: "No notes in Work" });
    const empty = categoryHeading.closest("section");
    expect(within(empty).getByRole("link", { name: "New note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Work",
    );

    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "zzz");
    const combined = await screen.findByRole("heading", { name: "No Work notes match that search" });
    expect(within(combined.closest("section")).getByRole("link", { name: "New note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Work",
    );
  });

  test("keeps the current notes visible while a search is loading", async () => {
    let resolveSearch;
    getNotes.mockResolvedValueOnce(NOTES);
    getNotes.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSearch = resolve;
      }),
    );
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "alpha");

    expect(await screen.findByText("Updating results...")).toBeInTheDocument();
    expect(screen.getByText("Alpha note")).toBeInTheDocument();
    expect(screen.queryByText("Loading your notes...")).not.toBeInTheDocument();

    await act(async () => {
      resolveSearch([]);
    });
    expect(await screen.findByRole("heading", { name: "No notes match that search" })).toBeInTheDocument();
    expect(screen.queryByText("Alpha note")).not.toBeInTheDocument();
  });

  test("clears stale results and offers Try again when a search fails", async () => {
    getNotes.mockResolvedValueOnce(NOTES);
    getNotes.mockRejectedValueOnce(new Error("search failed"));
    getNotes.mockResolvedValueOnce(NOTES);
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText("Alpha note");
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "boom");

    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText("Alpha note")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Alpha note")).toBeInTheDocument();
    expect(getNotes).toHaveBeenLastCalledWith("boom", "");
  });

  test(
    "dismisses a success message after a few seconds",
    async () => {
      renderDashboard([{ pathname: "/", state: { flash: "Note deleted" } }]);

      expect(await screen.findByText("Note deleted")).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByText("Note deleted")).not.toBeInTheDocument(), {
        timeout: 5000,
      });
    },
    7000,
  );

  test("toggles favorite from a dashboard card optimistically and restores on failure", async () => {
    let rejectFavorite;
    setNoteFavorite.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFavorite = reject;
      }),
    );
    const user = userEvent.setup();
    renderDashboard();

    const card = (await screen.findByText("Alpha note")).closest(".note-card");
    await user.click(within(card).getByRole("button", { name: "Add Alpha note to favorites" }));

    expect(setNoteFavorite).toHaveBeenCalledWith(1, true);
    expect(within(card).getByRole("button", { name: "Remove Alpha note from favorites" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    rejectFavorite({ response: { data: { message: "Favorite update failed" } } });

    expect(await screen.findByText("Favorite update failed")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Add Alpha note to favorites" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  test("archives a dashboard note and refreshes statistics", async () => {
    const user = userEvent.setup();
    renderDashboard();

    const card = (await screen.findByText("Beta note")).closest(".note-card");
    await user.click(within(card).getByRole("button", { name: "More actions for Beta note" }));
    const menu = screen.getByRole("menu", { name: "Actions for Beta note" });
    await user.click(within(menu).getByRole("menuitem", { name: "Archive note" }));

    await waitFor(() => expect(setNoteArchived).toHaveBeenCalledWith(2, true));
    expect(await screen.findByText("Note archived")).toBeInTheDocument();
    expect(screen.queryByText("Beta note")).not.toBeInTheDocument();
    expect(getNotesStats).toHaveBeenCalledTimes(2);
  });

  test("moves a dashboard note to Trash only after confirmation", async () => {
    const user = userEvent.setup();
    renderDashboard();

    const card = (await screen.findByText("Beta note")).closest(".note-card");
    await user.click(within(card).getByRole("button", { name: "Trash" }));
    let dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(trashNote).not.toHaveBeenCalled();

    await user.click(within(card).getByRole("button", { name: "Trash" }));
    dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    await waitFor(() => expect(trashNote).toHaveBeenCalledWith(2));
    expect(await screen.findByText("Moved to Trash")).toBeInTheDocument();
    expect(screen.queryByText("Beta note")).not.toBeInTheDocument();
    expect(getNotesStats).toHaveBeenCalledTimes(2);
  });
});
