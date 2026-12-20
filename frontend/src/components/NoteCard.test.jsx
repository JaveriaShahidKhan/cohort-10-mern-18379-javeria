import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import NoteCard from "./NoteCard";

const baseNote = {
  id: 1,
  title: "Alpha note",
  content: "<p>Body text</p>",
  pinned: false,
  updatedAt: "2026-12-15T10:00:00.000Z",
};

function renderCard(overrides = {}) {
  const props = {
    note: baseNote,
    onDelete: vi.fn(),
    deleting: false,
    onTogglePin: vi.fn(),
    pinning: false,
    onToggleFavorite: vi.fn(),
    favoriting: false,
    onArchive: vi.fn(),
    archiving: false,
    ...overrides,
  };

  render(
    <MemoryRouter>
      <NoteCard {...props} />
    </MemoryRouter>,
  );

  return props;
}

describe("NoteCard pin icon", () => {
  test("renders an icon-only pin button, not a Pin text button", () => {
    renderCard();

    const pinButton = screen.getByRole("button", { name: "Pin note" });

    expect(pinButton).toHaveAttribute("aria-pressed", "false");
    expect(pinButton).toHaveAttribute("title", "Pin note");
    expect(pinButton).toHaveTextContent("");
    expect(pinButton.querySelector("svg")).not.toBeNull();
  });

  test("shows the active state for a pinned note", () => {
    renderCard({ note: { ...baseNote, pinned: true } });

    const pinButton = screen.getByRole("button", { name: "Unpin note" });

    expect(pinButton).toHaveAttribute("aria-pressed", "true");
    expect(pinButton.className).toContain("note-card__pin--active");
  });

  test("calls onTogglePin with the note", async () => {
    const user = userEvent.setup();
    const props = renderCard();

    await user.click(screen.getByRole("button", { name: "Pin note" }));

    expect(props.onTogglePin).toHaveBeenCalledWith(baseNote);
  });

  test("renders an accessible favorite button, active state and toggles without opening the note", async () => {
    const user = userEvent.setup();
    const props = renderCard({ note: { ...baseNote, isFavorite: true } });

    const favoriteButton = screen.getByRole("button", { name: "Remove Alpha note from favorites" });
    expect(favoriteButton).toHaveAttribute("aria-pressed", "true");
    expect(favoriteButton.className).toContain("note-card__favorite--active");
    expect(favoriteButton).toHaveAttribute("title", "Remove Alpha note from favorites");

    await user.click(favoriteButton);
    expect(props.onToggleFavorite).toHaveBeenCalledWith({ ...baseNote, isFavorite: true });
  });

  test("shows Add to favorites for a note that is not a favorite and disables while in flight", () => {
    renderCard({ note: { ...baseNote, isFavorite: false }, favoriting: true });

    const favoriteButton = screen.getByRole("button", { name: "Add Alpha note to favorites" });
    expect(favoriteButton).toHaveAttribute("aria-pressed", "false");
    expect(favoriteButton).toBeDisabled();
  });

  test("offers favorite toggle in the overflow menu too", async () => {
    const user = userEvent.setup();
    const props = renderCard();

    await user.click(screen.getByRole("button", { name: "More actions for Alpha note" }));
    const menu = screen.getByRole("menu", { name: "Actions for Alpha note" });
    await user.click(within(menu).getByRole("menuitem", { name: "Add to favorites" }));

    expect(props.onToggleFavorite).toHaveBeenCalledWith(baseNote);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("shows last-viewed information for recent notes", () => {
    const lastViewedAt = "2026-12-20T09:30:00.000Z";
    renderCard({ note: { ...baseNote, lastViewedAt } });

    expect(screen.getByText(/^Last viewed /)).toHaveAttribute("dateTime", lastViewedAt);
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
  });

  test("is disabled while the pin request is in flight", () => {
    renderCard({ pinning: true });

    expect(screen.getByRole("button", { name: "Pin note" })).toBeDisabled();
  });
});

describe("NoteCard details and actions", () => {
  test("shows the title, stripped preview, category badge, updated date and edit link", () => {
    renderCard({ note: { ...baseNote, category: "Work", content: "<p>Body <strong>text</strong></p>" } });

    expect(screen.getByRole("heading", { name: "Alpha note" })).toBeInTheDocument();
    expect(screen.getByText("Body text")).toBeInTheDocument();
    expect(screen.getByText("Work")).toBeInTheDocument();
    expect(screen.getByText(/^Updated /)).toHaveAttribute("dateTime", baseNote.updatedAt);
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/notes/1");
    expect(screen.getByRole("link", { name: /Alpha note/ })).toHaveAttribute("href", "/notes/1");
  });

  test("defaults the category badge to Personal when a note has none", () => {
    renderCard({ note: { ...baseNote, category: undefined } });

    expect(screen.getByText("Personal")).toBeInTheDocument();
  });

  test("calls onDelete from the direct Trash button", async () => {
    const user = userEvent.setup();
    const props = renderCard();

    await user.click(screen.getByRole("button", { name: "Trash" }));
    expect(props.onDelete).toHaveBeenCalledWith(baseNote);
  });

  test("shows Moving... and disables the Trash button while the request is in flight", () => {
    renderCard({ deleting: true });

    expect(screen.getByRole("button", { name: "Moving..." })).toBeDisabled();
  });

  test("opens the three-dot menu with secondary actions and moves focus into it", async () => {
    const user = userEvent.setup();
    const props = renderCard();
    const trigger = screen.getByRole("button", { name: "More actions for Alpha note" });

    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu", { name: "Actions for Alpha note" });
    const editItem = within(menu).getByRole("menuitem", { name: "Edit note" });
    const pinItem = within(menu).getByRole("menuitem", { name: "Pin note" });
    const archiveItem = within(menu).getByRole("menuitem", { name: "Archive note" });
    const trashItem = within(menu).getByRole("menuitem", { name: "Move to Trash" });

    expect(editItem).toHaveAttribute("href", "/notes/1");
    expect(archiveItem).toBeInTheDocument();
    expect(trashItem).toBeInTheDocument();
    await waitFor(() => expect(editItem).toHaveFocus());

    await user.keyboard("{ArrowDown}");
    expect(pinItem).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(editItem).toHaveFocus();

    await user.click(pinItem);
    expect(props.onTogglePin).toHaveBeenCalledWith(baseNote);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("calls onArchive from the menu and closes the menu", async () => {
    const user = userEvent.setup();
    const props = renderCard();

    await user.click(screen.getByRole("button", { name: "More actions for Alpha note" }));
    const menu = screen.getByRole("menu", { name: "Actions for Alpha note" });
    await user.click(within(menu).getByRole("menuitem", { name: "Archive note" }));

    expect(props.onArchive).toHaveBeenCalledWith(baseNote);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("calls onDelete from the Move to Trash menu item and closes the menu", async () => {
    const user = userEvent.setup();
    const props = renderCard();

    await user.click(screen.getByRole("button", { name: "More actions for Alpha note" }));
    const menu = screen.getByRole("menu", { name: "Actions for Alpha note" });
    await user.click(within(menu).getByRole("menuitem", { name: "Move to Trash" }));

    expect(props.onDelete).toHaveBeenCalledWith(baseNote);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("closes the menu on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    renderCard();
    const trigger = screen.getByRole("button", { name: "More actions for Alpha note" });

    await user.click(trigger);
    await screen.findByRole("menu", { name: "Actions for Alpha note" });
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test("closes the menu when clicking outside of it", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(screen.getByRole("button", { name: "More actions for Alpha note" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("uses the compact list layout when view is list", () => {
    renderCard({ view: "list" });

    expect(document.querySelector(".note-card")).toHaveClass("note-card--list");
  });
});

describe("NoteCard archive and trash variants", () => {
  test("an archived card shows archived metadata and unarchive/move-to-trash actions only", async () => {
    const user = userEvent.setup();
    const props = renderCard({
      note: { ...baseNote, category: "Work", archivedAt: "2026-12-19T09:00:00.000Z" },
      variant: "archive",
      onUnarchive: vi.fn(),
    });

    expect(screen.getByText(/^Archived /)).toHaveAttribute("dateTime", "2026-12-19T09:00:00.000Z");
    expect(screen.queryByRole("button", { name: "Pin note" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeInTheDocument();
    expect(screen.getByText("Work")).toBeInTheDocument();
    expect(screen.getByText("Body text")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Unarchive Alpha note" }));
    expect(props.onUnarchive).toHaveBeenCalledWith(props.note);

    await user.click(screen.getByRole("button", { name: "More actions for Alpha note" }));
    const menu = screen.getByRole("menu", { name: "Actions for Alpha note" });
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent.trim())).toEqual([
      "View note",
      "Unarchive",
      "Move to Trash",
    ]);
  });

  test("a trashed card distinguishes Restore and Delete permanently actions", async () => {
    const user = userEvent.setup();
    const note = { ...baseNote, trashedAt: "2026-12-20T09:00:00.000Z" };
    const props = renderCard({
      note,
      variant: "trash",
      onRestore: vi.fn(),
      onDeletePermanently: vi.fn(),
    });

    expect(screen.getByText(/^Trashed /)).toHaveAttribute("dateTime", "2026-12-20T09:00:00.000Z");
    expect(screen.queryByRole("button", { name: "Pin note" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Restore Alpha note" }));
    expect(props.onRestore).toHaveBeenCalledWith(note);

    await user.click(screen.getByRole("button", { name: "Delete permanently" }));
    expect(props.onDeletePermanently).toHaveBeenCalledWith(note);

    await user.click(screen.getByRole("button", { name: "More actions for Alpha note" }));
    const menu = screen.getByRole("menu", { name: "Actions for Alpha note" });
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent.trim())).toEqual([
      "View note",
      "Restore",
      "Delete permanently",
    ]);
  });

  test("disables archive and trash actions while their requests are in flight", () => {
    renderCard({
      note: { ...baseNote, trashedAt: "2026-12-20T09:00:00.000Z" },
      variant: "trash",
      restoring: true,
      deletingPermanently: true,
      onRestore: vi.fn(),
      onDeletePermanently: vi.fn(),
    });

    expect(screen.getByRole("button", { name: "Restoring..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Deleting..." })).toBeDisabled();
  });
});

describe("NoteCard selection", () => {
  test("does not render a checkbox unless selection mode is active", () => {
    renderCard();

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  test("renders an accessible checkbox, selected styling and calls onSelect", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    renderCard({ selectable: true, selected: true, onSelect });

    const checkbox = screen.getByRole("checkbox", { name: "Select Alpha note" });
    expect(checkbox).toBeChecked();
    expect(document.querySelector(".note-card")).toHaveClass("note-card--selectable", "note-card--selected");

    await user.click(checkbox);
    expect(onSelect).toHaveBeenCalledWith(1);
  });
});
