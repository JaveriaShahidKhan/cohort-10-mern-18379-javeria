import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const tiptap = vi.hoisted(() => {
  const state = { href: "", active: false, calls: [], options: null };
  const chain = {};
  for (const name of [
    "focus",
    "extendMarkRange",
    "setLink",
    "unsetLink",
    "toggleBold",
    "toggleItalic",
    "toggleUnderline",
    "toggleHeading",
    "toggleBulletList",
    "toggleOrderedList",
    "unsetAllMarks",
    "clearNodes",
    "undo",
    "redo",
  ]) {
    chain[name] = (...args) => {
      state.calls.push([name, ...args]);
      return chain;
    };
  }
  chain.run = () => {
    state.calls.push(["run"]);
    return {};
  };

  const editor = {
    chain: () => chain,
    isActive: () => state.active,
    getAttributes: () => ({ href: state.href }),
    getHTML: () => "<p></p>",
    setEditable: vi.fn(),
    commands: { setContent: vi.fn() },
    can: () => ({ undo: () => true, redo: () => true }),
  };

  const useEditor = vi.fn((options) => {
    state.options = options;
    return editor;
  });

  return { state, editor, useEditor, EditorContent: () => null };
});

vi.mock("@tiptap/react", () => ({ useEditor: tiptap.useEditor, EditorContent: tiptap.EditorContent }));
vi.mock("@tiptap/starter-kit", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-underline", () => ({ default: {} }));
vi.mock("@tiptap/extension-link", () => ({ default: { configure: () => ({}) } }));

import NoteEditor from "./NoteEditor";

const TOOLBAR_NAMES = [
  "Bold",
  "Italic",
  "Underline",
  "Heading 1",
  "Heading 2",
  "Heading 3",
  "Bullet list",
  "Numbered list",
  "Link",
  "Clear formatting",
  "Undo",
  "Redo",
];

function renderEditor() {
  return render(<NoteEditor value="" onChange={vi.fn()} />);
}

describe("NoteEditor", () => {
  beforeEach(() => {
    tiptap.state.href = "";
    tiptap.state.active = false;
    tiptap.state.calls.length = 0;
    tiptap.state.options = null;
  });

  test("gives every toolbar button an accessible name and associates the editor with its label", () => {
    renderEditor();

    expect(screen.getByRole("toolbar", { name: "Formatting" })).toBeInTheDocument();
    for (const name of TOOLBAR_NAMES) {
      const button = screen.getByRole("button", { name });
      expect(button).toHaveAttribute("aria-label", name);
      expect(button).toHaveAttribute("title", name);
    }

    const attributes = tiptap.state.options.editorProps.attributes;
    expect(attributes.id).toBe("content-editor");
    expect(attributes["aria-labelledby"]).toBe("content-editor-label");
    expect(attributes.role).toBe("textbox");
    expect(attributes["aria-multiline"]).toBe("true");
  });

  test("opens an application link dialog instead of window.prompt and normalizes bare domains", async () => {
    const promptSpy = vi.spyOn(window, "prompt").mockImplementation(() => null);
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: "Link" }));
    expect(promptSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: "Edit link" });
    expect(dialog).toHaveAttribute("aria-modal", "true");

    const input = screen.getByLabelText("Link URL");
    expect(input).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Remove link" })).not.toBeInTheDocument();

    await user.type(input, "example.com");
    await user.click(screen.getByRole("button", { name: "Save link" }));

    expect(tiptap.state.calls).toContainEqual(["extendMarkRange", "link"]);
    expect(tiptap.state.calls).toContainEqual(["setLink", { href: "https://example.com/" }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    promptSpy.mockRestore();
  });

  test("rejects empty and unsafe link URLs and closes on Escape", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: "Link" }));
    const input = screen.getByLabelText("Link URL");

    await user.click(screen.getByRole("button", { name: "Save link" }));
    expect(screen.getByText("Enter a URL, or use Remove link.")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "link-url-error");

    await user.type(input, "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Save link" }));
    expect(screen.getByText("Only http, https and mailto links are allowed.")).toBeInTheDocument();
    expect(tiptap.state.calls.some(([name]) => name === "setLink")).toBe(false);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Link" })).toHaveFocus();
  });

  test("edits and removes an existing link through the dialog", async () => {
    tiptap.state.href = "https://old.example/path";
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: "Link" }));
    expect(screen.getByLabelText("Link URL")).toHaveValue("https://old.example/path");

    await user.click(screen.getByRole("button", { name: "Remove link" }));
    expect(tiptap.state.calls).toContainEqual(["extendMarkRange", "link"]);
    expect(tiptap.state.calls).toContainEqual(["unsetLink"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    tiptap.state.calls.length = 0;
    await user.click(screen.getByRole("button", { name: "Link" }));
    const input = screen.getByLabelText("Link URL");
    await user.clear(input);
    await user.type(input, "mailto:hello@example.com");
    await user.click(screen.getByRole("button", { name: "Save link" }));
    expect(tiptap.state.calls).toContainEqual(["setLink", { href: "mailto:hello@example.com" }]);
  });

  test("submitting the link dialog does not submit an enclosing note form", async () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <NoteEditor value="" onChange={vi.fn()} />
      </form>,
    );

    await user.click(screen.getByRole("button", { name: "Link" }));
    await user.type(screen.getByLabelText("Link URL"), "example.com");
    await user.click(screen.getByRole("button", { name: "Save link" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
