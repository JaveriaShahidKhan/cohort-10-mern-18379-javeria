import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Recent from "./Recent";

vi.mock("../api/notes.api", () => ({
  getRecentNotes: vi.fn(),
  trashNote: vi.fn(),
  setNoteArchived: vi.fn(),
  setNoteFavorite: vi.fn(),
  setNotePinned: vi.fn(),
}));

import { getRecentNotes, setNoteArchived, setNoteFavorite, setNotePinned, trashNote } from "../api/notes.api";

const RECENT = [
  {
    id: 1,
    title: "Latest note",
    content: "<p>Just opened</p>",
    category: "Work",
    pinned: false,
    isFavorite: false,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
    lastViewedAt: "2026-12-20T12:00:00.000Z",
  },
  {
    id: 2,
    title: "Older note",
    content: "<p>Opened earlier</p>",
    category: "Study",
    pinned: true,
    isFavorite: true,
    createdAt: "2026-12-09T10:00:00.000Z",
    updatedAt: "2026-12-13T10:00:00.000Z",
    lastViewedAt: "2026-12-20T10:00:00.000Z",
  },
  {
    id: 3,
    title: "Middle note",
    content: "<p>In between</p>",
    category: "Ideas",
    pinned: false,
    isFavorite: false,
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:00.000Z",
    lastViewedAt: "2026-12-20T11:00:00.000Z",
  },
];

function renderRecent() {
  return render(
    <MemoryRouter initialEntries={["/recent"]}>
      <Recent />
    </MemoryRouter>,
  );
}

async function renderLoaded() {
  const user = userEvent.setup();
  renderRecent();
  await screen.findByText("Latest note");
  return { user };
}

function cardTitlesInOrder() {
  return screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

beforeEach(() => {
  localStorage.clear();
  document.body.style.overflow = "";
  vi.clearAllMocks();
  getRecentNotes.mockResolvedValue(RECENT);
  setNoteFavorite.mockResolvedValue({ ...RECENT[0], isFavorite: true });
  setNotePinned.mockImplementation(async (id, pinned) => ({ ...RECENT.find((n) => n.id === id), pinned }));
  trashNote.mockResolvedValue(1);
  setNoteArchived.mockResolvedValue({ id: 2, archivedAt: "2026-12-20T10:00:00.000Z" });
});

describe("Recent Notes page", () => {
  test("renders notes most recently viewed first with title, category and last-viewed time", async () => {
    await renderLoaded();

    expect(screen.getByRole("heading", { level: 1, name: "Recent Notes" })).toBeInTheDocument();
    expect(screen.getByText("3 notes")).toBeInTheDocument();
    expect(getRecentNotes).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Search recent notes")).toBeInTheDocument();
    expect(screen.getByLabelText("Sort")).toHaveValue("viewed");
    expect(screen.getByLabelText("Sort")).toHaveDisplayValue("Recently Viewed");

    expect(cardTitlesInOrder()).toEqual(["Latest note", "Middle note", "Older note"]);
    const latestCard = screen.getByRole("heading", { name: "Latest note" }).closest(".note-card");
    expect(within(latestCard).getByText("Work")).toBeInTheDocument();
    expect(within(latestCard).getByText(/^Last viewed /)).toHaveAttribute(
      "dateTime",
      RECENT[0].lastViewedAt,
    );
    expect(screen.getAllByText(/^Last viewed /)).toHaveLength(3);
  });

  test("changes viewing order locally with the sort control and persists grid/list preference", async () => {
    const { user } = await renderLoaded();

    await user.selectOptions(screen.getByLabelText("Sort"), "viewed-asc");
    expect(cardTitlesInOrder()).toEqual(["Older note", "Middle note", "Latest note"]);

    await user.selectOptions(screen.getByLabelText("Sort"), "updated");
    expect(cardTitlesInOrder()).toEqual(["Latest note", "Older note", "Middle note"]);

    await user.click(screen.getByRole("button", { name: "List view" }));
    expect(document.querySelector(".notes-list")).not.toBeNull();
    expect(localStorage.getItem("notes.recent.view")).toBe("list");
    expect(getRecentNotes).toHaveBeenCalledTimes(1);
  });

  test("search and category filters run locally without extra API requests", async () => {
    const { user } = await renderLoaded();

    await user.type(screen.getByLabelText("Search recent notes"), "older");
    expect(cardTitlesInOrder()).toEqual(["Older note"]);

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    await user.click(screen.getByRole("button", { name: "Filter" }));
    const dialog = await screen.findByRole("dialog", { name: "Filters" });
    await user.selectOptions(within(dialog).getByLabelText("Category"), "Work");
    await user.click(within(dialog).getByRole("button", { name: "Apply" }));

    expect(cardTitlesInOrder()).toEqual(["Latest note"]);
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toBeInTheDocument();
    expect(getRecentNotes).toHaveBeenCalledTimes(1);
  });

  test("favorites optimistically and rolls back the card when the request fails", async () => {
    const user = userEvent.setup();
    let rejectFavorite;
    setNoteFavorite.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFavorite = reject;
      }),
    );
    renderRecent();
    await screen.findByText("Latest note");

    await user.click(screen.getByRole("button", { name: "Add Latest note to favorites" }));

    expect(setNoteFavorite).toHaveBeenCalledWith(1, true);
    const activeButton = screen.getByRole("button", { name: "Remove Latest note from favorites" });
    expect(activeButton).toHaveAttribute("aria-pressed", "true");

    rejectFavorite({ response: { data: { message: "Favorite update failed" } } });

    expect(await screen.findByText("Favorite update failed")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add Latest note to favorites" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByText(/^Last viewed /)).toHaveLength(3);
  });

  test("keeps the last-viewed timestamp after a successful favorite toggle", async () => {
    const { user } = await renderLoaded();

    await user.click(screen.getByRole("button", { name: "Add Latest note to favorites" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Remove Latest note from favorites" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    const latestCard = screen.getByRole("heading", { name: "Latest note" }).closest(".note-card");
    expect(within(latestCard).getByText(/^Last viewed /)).toHaveAttribute(
      "dateTime",
      RECENT[0].lastViewedAt,
    );
    expect(cardTitlesInOrder()).toEqual(["Latest note", "Middle note", "Older note"]);
  });

  test("shows a polished empty state", async () => {
    getRecentNotes.mockResolvedValueOnce([]);
    renderRecent();

    expect(await screen.findByRole("heading", { level: 2, name: "No recently viewed notes" })).toBeInTheDocument();
    expect(screen.getByText("Open a note and it will appear here, most recent first.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse all notes" })).toHaveAttribute("href", "/notes");
  });

  test("shows loading and an error state that retries", async () => {
    let rejectFirst;
    getRecentNotes.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFirst = reject;
      }),
    );
    getRecentNotes.mockResolvedValueOnce(RECENT);
    const user = userEvent.setup();
    renderRecent();

    expect(screen.getByText("Loading recent notes...")).toBeInTheDocument();
    rejectFirst({ response: { data: { message: "Recent notes failed to load" } } });

    expect(await screen.findByRole("heading", { name: "Could not load recent notes" })).toBeInTheDocument();
    expect(screen.getByText("Recent notes failed to load")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Latest note")).toBeInTheDocument();
    expect(getRecentNotes).toHaveBeenCalledTimes(2);
  });

  test("handles pin, delete and search-empty states on Recent Notes", async () => {
    const { user } = await renderLoaded();

    const latestCard = screen.getByRole("heading", { name: "Latest note" }).closest(".note-card");
    await user.click(within(latestCard).getByRole("button", { name: "Pin note" }));
    await waitFor(() => expect(setNotePinned).toHaveBeenCalledWith(1, true));

    const card = screen.getByRole("heading", { name: "Middle note" }).closest(".note-card");
    await user.click(within(card).getByRole("button", { name: "Trash" }));
    const dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(trashNote).toHaveBeenCalledWith(3));
    expect(screen.queryByText("Middle note")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Search recent notes"), "nothing");
    expect(screen.getByRole("heading", { name: "No recent notes match that search" })).toBeInTheDocument();
  });
});
