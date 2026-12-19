import { useEffect } from "react";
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

function ToolbarButton({ onClick, active, disabled, children, label }) {
  return (
    <button
      type="button"
      className={`toolbar__button${active ? " toolbar__button--active" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={Boolean(active)}
      title={label}
    >
      {children}
    </button>
  );
}

export default function NoteEditor({ value, onChange, disabled }) {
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
        class: "editor__content",
        "aria-label": "Note content",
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

  function setLink() {
    const previous = editor.getAttributes("link").href || "";
    const url = window.prompt("Link URL", previous);
    if (url === null) return;

    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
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

        <ToolbarButton label="Link" active={editor.isActive("link")} disabled={disabled} onClick={setLink}>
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
    </div>
  );
}
