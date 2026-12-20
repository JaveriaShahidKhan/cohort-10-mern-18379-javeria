import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";

// Rich text editor. StartKit ships link and underline in v3, so they are disabled
// there and added explicitly to keep the toolbar in one place.
const EXTENSIONS = [
  StarterKit.configure({ link: false, underline: false }),
  Underline,
  Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] }),
];

function ToolbarButton({ onClick, active, disabled, children, label, buttonRef }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`toolbar__button${active ? " toolbar__button--active" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={Boolean(active)}
      title={label}
    >
      {children}
    </button>
  );
}

function normalizeLinkUrl(raw) {
  const value = raw.trim();
  if (!value) return { error: "Enter a URL, or use Remove link." };

  if (/^mailto:/i.test(value)) {
    const address = value.slice(7).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      return { error: "Enter a valid email address after mailto:." };
    }
    return { url: `mailto:${address}` };
  }

  // Bare domains get https:// so "example.com" works without typing a scheme.
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  if (!/^https?:\/\//i.test(candidate)) {
    return { error: "Only http, https and mailto links are allowed." };
  }

  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname) return { error: "Enter a valid URL." };
    return { url: parsed.toString() };
  } catch {
    return { error: "Enter a valid URL, for example https://example.com." };
  }
}

// Application dialog used to add, edit or remove a link. TipTap only applies the
// change once the URL has been checked.
function LinkDialog({ initialUrl, hasExistingLink, onApply, onRemove, onClose }) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState("");
  const panelRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== "Tab") return;

    const panel = panelRef.current;
    if (!panel) return;
    const focusable = Array.from(panel.querySelectorAll("button:not(:disabled), input:not(:disabled)"));
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    // The dialog is rendered in a portal, but React events still bubble through
    // the editor's tree; without this the note's own form would also submit.
    event.stopPropagation();
    const result = normalizeLinkUrl(url);
    if (result.error) {
      setError(result.error);
      return;
    }
    onApply(result.url);
  }

  return createPortal(
    <div
      className="modal"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        ref={panelRef}
        className="modal__panel card modal__panel--form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-dialog-title"
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        noValidate
      >
        <h2 id="link-dialog-title">Edit link</h2>
        <p className="muted">Select text in the note, then paste a web address or an email link here.</p>

        <label htmlFor="link-url">Link URL</label>
        <input
          ref={inputRef}
          id="link-url"
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="https://example.com"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            if (error) setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "link-url-error" : undefined}
        />
        {error ? (
          <p id="link-url-error" className="field-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="modal__actions">
          {hasExistingLink ? (
            <button type="button" className="btn btn--danger" onClick={onRemove}>
              Remove link
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary">
            Save link
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

export default function NoteEditor({ value, onChange, disabled }) {
  const [linkDialog, setLinkDialog] = useState(null);
  const linkButtonRef = useRef(null);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: value || "<p></p>",
    editable: !disabled,
    // Create the ProseMirror view after mount. With the default (true) a hard
    // load of /notes/new or /notes/:id calls getHTML() before the view exists and
    // crashes with "Cannot read properties of null (reading 'cached')".
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id: "content-editor",
        class: "editor__content",
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": "content-editor-label",
      },
    },
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      onChange(html === "<p></p>" ? "" : html);
    },
  });

  // Keep the editor in sync when a different note is loaded.
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const next = value || "<p></p>";
    if (next !== current) editor.commands.setContent(next, { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    if (editor) editor.setEditable(!disabled);
  }, [editor, disabled]);

  if (!editor) return null;

  function openLinkDialog() {
    const href = editor.getAttributes("link").href || "";
    setLinkDialog({ url: href, hasExistingLink: Boolean(href) });
  }

  function closeLinkDialog({ restoreFocus = true } = {}) {
    setLinkDialog(null);
    if (restoreFocus) linkButtonRef.current?.focus();
  }

  function applyLink(url) {
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    setLinkDialog(null);
  }

  function removeLink() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkDialog(null);
  }

  return (
    <div className="editor">
      <div className="toolbar" role="toolbar" aria-label="Formatting">
        <ToolbarButton label="Bold" active={editor.isActive("bold")} disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}>
          <strong>B</strong>
        </ToolbarButton>
        <ToolbarButton label="Italic" active={editor.isActive("italic")} disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}>
          <em>I</em>
        </ToolbarButton>
        <ToolbarButton label="Underline" active={editor.isActive("underline")} disabled={disabled}
          onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <u>U</u>
        </ToolbarButton>

        <span className="toolbar__divider" aria-hidden="true" />

        <ToolbarButton label="Heading 1" active={editor.isActive("heading", { level: 1 })} disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
          H1
        </ToolbarButton>
        <ToolbarButton label="Heading 2" active={editor.isActive("heading", { level: 2 })} disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          H2
        </ToolbarButton>
        <ToolbarButton label="Heading 3" active={editor.isActive("heading", { level: 3 })} disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          H3
        </ToolbarButton>

        <span className="toolbar__divider" aria-hidden="true" />

        <ToolbarButton label="Bullet list" active={editor.isActive("bulletList")} disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}>
          &bull; List
        </ToolbarButton>
        <ToolbarButton label="Numbered list" active={editor.isActive("orderedList")} disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          1. List
        </ToolbarButton>

        <span className="toolbar__divider" aria-hidden="true" />

        <ToolbarButton
          label="Link"
          buttonRef={linkButtonRef}
          active={editor.isActive("link")}
          disabled={disabled}
          onClick={openLinkDialog}
        >
          Link
        </ToolbarButton>
        <ToolbarButton label="Clear formatting" disabled={disabled}
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>
          Clear
        </ToolbarButton>
        <ToolbarButton label="Undo" disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}>
          Undo
        </ToolbarButton>
        <ToolbarButton label="Redo" disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}>
          Redo
        </ToolbarButton>
      </div>

      <EditorContent editor={editor} />

      {linkDialog ? (
        <LinkDialog
          initialUrl={linkDialog.url}
          hasExistingLink={linkDialog.hasExistingLink}
          onApply={applyLink}
          onRemove={removeLink}
          onClose={() => closeLinkDialog()}
        />
      ) : null}
    </div>
  );
}
