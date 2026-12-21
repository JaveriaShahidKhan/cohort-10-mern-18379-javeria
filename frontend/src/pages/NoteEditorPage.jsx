import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Archive, ArchiveRestore, RotateCcw, Trash2 } from "lucide-react";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import NoteEditor from "../components/NoteEditor";
import TagSelector from "../components/TagSelector";
import Toast from "../components/Toast";
import { apiErrorMessage } from "../api/axiosInstance";
import {
  createNote,
  deleteNotePermanently,
  getNote,
  recordNoteViewOnce,
  restoreNote,
  setNoteArchived,
  trashNote,
  updateNote,
} from "../api/notes.api";
import { getTags } from "../api/tags.api";
import { CATEGORIES, NO_CATEGORY_LABEL } from "../constants/categories";
import { validateNoteForSave } from "../utils/noteValidation";

function mergeTagLists(existing, incoming) {
  const map = new Map((existing || []).map((tag) => [Number(tag.id), tag]));
  for (const tag of incoming || []) {
    if (tag?.id === undefined || tag?.id === null) continue;
    const id = Number(tag.id);
    const previous = map.get(id);
    map.set(id, {
      id,
      name: tag.name,
      noteCount: tag.noteCount !== undefined ? Number(tag.noteCount) : previous?.noteCount ?? 0,
    });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
}

export default function NoteEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNew = !id;

  // The dashboard can link to /notes/new?category=Work so the chip the visitor
  // already picked carries over. Unknown or missing values mean "No Category".
  const requestedCategory = searchParams.get("category");
  const initialCategory =
    isNew && CATEGORIES.includes(requestedCategory) ? requestedCategory : "";

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [availableTags, setAvailableTags] = useState([]);
  const [selectedTagIds, setSelectedTagIds] = useState([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState("");
  const [archivedAt, setArchivedAt] = useState(null);
  const [trashedAt, setTrashedAt] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState("");
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [toast, setToast] = useState(null);

  const dismissToast = useCallback(() => setToast(null), []);

  const readOnly = Boolean(archivedAt || trashedAt);
  const isTrashed = Boolean(trashedAt);
  const isArchived = Boolean(archivedAt) && !isTrashed;

  const handleContentChange = useCallback((html) => setContent(html), []);

  const loadTags = useCallback(async ({ signal } = {}) => {
    setTagsLoading(true);
    setTagsError("");
    try {
      const list = await getTags();
      if (signal?.cancelled) return;
      setAvailableTags((current) => mergeTagLists(current, Array.isArray(list) ? list : []));
    } catch (requestError) {
      if (!signal?.cancelled) setTagsError(apiErrorMessage(requestError));
    } finally {
      if (!signal?.cancelled) setTagsLoading(false);
    }
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    loadTags({ signal });
    return () => {
      signal.cancelled = true;
    };
  }, [loadTags]);

  const loadNote = useCallback(
    async ({ signal } = {}) => {
      if (isNew) return;

      setLoading(true);
      setLoadError("");

      try {
        const note = await getNote(id);
        if (signal?.cancelled) return;
        setTitle(note.title);
        setContent(note.content || "");
        setCategory(note.category && CATEGORIES.includes(note.category) ? note.category : "");
        setArchivedAt(note.archivedAt || null);
        setTrashedAt(note.trashedAt || null);
        const noteTags = Array.isArray(note.tags) ? note.tags : [];
        setAvailableTags((current) => mergeTagLists(current, noteTags));
        setSelectedTagIds(noteTags.map((tag) => Number(tag.id)));
        setError("");
        setActionError("");
        // Record the open once per view, but only for active notes: archived
        // and trashed notes should not enter Recent. Tracking failures must
        // never stop the editor from working.
        if (!note.archivedAt && !note.trashedAt) {
          recordNoteViewOnce(id).catch(() => {});
        }
      } catch (requestError) {
        if (!signal?.cancelled) setLoadError(apiErrorMessage(requestError));
      } finally {
        if (!signal?.cancelled) setLoading(false);
      }
    },
    [id, isNew],
  );

  useEffect(() => {
    if (isNew) return undefined;

    const signal = { cancelled: false };
    loadNote({ signal });
    return () => {
      signal.cancelled = true;
    };
  }, [isNew, loadNote]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (readOnly) return;

    const validation = validateNoteForSave({ title, content });
    if (!validation.valid) {
      setError("");
      setToast({ id: Date.now(), message: validation.message });
      return;
    }

    setError("");
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        content,
        category: category || null,
        tagIds: selectedTagIds,
      };
      if (isNew) {
        await createNote(payload);
      } else {
        await updateNote(id, payload);
      }
      navigate("/", { replace: true, state: { flash: isNew ? "Note created" : "Note saved" } });
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
      setSaving(false);
    }
  }

  async function runLifecycleAction(action, request, destination, flashMessage) {
    if (isNew || pendingAction) return;
    setPendingAction(action);
    setActionError("");

    try {
      await request();
      navigate(destination, { replace: true, state: { flash: flashMessage } });
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
      setPendingAction("");
    }
  }

  async function handleConfirmDanger() {
    if (!confirmAction || pendingAction) return;
    const action = confirmAction;
    setPendingAction(action);
    setActionError("");

    try {
      if (action === "trash") {
        await trashNote(id);
        navigate("/trash", { replace: true, state: { flash: "Moved to Trash" } });
      } else {
        await deleteNotePermanently(id);
        navigate("/trash", { replace: true, state: { flash: "Note permanently deleted" } });
      }
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
      setConfirmAction(null);
      setPendingAction("");
    }
  }

  const backTo = isTrashed ? "/trash" : isArchived ? "/archive" : "/";
  const backLabel = isTrashed ? "Back to Trash" : isArchived ? "Back to Archive" : "Back to your notes";
  const pageTitle = isNew
    ? "New note"
    : isTrashed
      ? "Note in Trash"
      : isArchived
        ? "Archived note"
        : "Edit note";
  const busy = saving || Boolean(pendingAction);

  const pageHeader = (
    <header className="page__header">
      <div>
        <p className="muted">
          <Link className="back-link" to={backTo}>
            &larr; {backLabel}
          </Link>
        </p>
        <h1>{pageTitle}</h1>
      </div>
    </header>
  );

  if (loading) {
    return (
      <main className="page">
        {pageHeader}
        <Loader label="Loading the note..." />
      </main>
    );
  }

  // A note that could not be loaded must never turn into an empty editable form:
  // saving that form would either overwrite the real note or repeat the failure.
  if (loadError) {
    return (
      <main className="page">
        {pageHeader}
        <section className="card card__body">
          <Alert>{loadError}</Alert>
          <div className="page__actions">
            <button type="button" className="btn btn--primary" onClick={() => loadNote()}>
              Try again
            </button>
            <Link className="btn btn--ghost" to="/">
              Back to your notes
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      {pageHeader}

      {isArchived ? (
        <div className="note-state-banner" role="status">
          <Archive size={18} aria-hidden="true" />
          <p>This note is in Archive. Unarchive it to edit again.</p>
          <div className="note-state-banner__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() =>
                runLifecycleAction(
                  "unarchive",
                  () => setNoteArchived(id, false),
                  "/",
                  "Note unarchived",
                )
              }
              disabled={busy}
            >
              <ArchiveRestore size={16} aria-hidden="true" />
              {pendingAction === "unarchive" ? "Unarchiving..." : "Unarchive"}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--danger-ghost"
              onClick={() => setConfirmAction("trash")}
              disabled={busy}
            >
              <Trash2 size={16} aria-hidden="true" />
              Move to Trash
            </button>
          </div>
        </div>
      ) : null}

      {isTrashed ? (
        <div className="note-state-banner note-state-banner--danger" role="status">
          <Trash2 size={18} aria-hidden="true" />
          <p>This note is in Trash. Restore it to edit again, or delete it permanently.</p>
          <div className="note-state-banner__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => runLifecycleAction("restore", () => restoreNote(id), "/", "Note restored")}
              disabled={busy}
            >
              <RotateCcw size={16} aria-hidden="true" />
              {pendingAction === "restore" ? "Restoring..." : "Restore"}
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => setConfirmAction("permanent")}
              disabled={busy}
            >
              <Trash2 size={16} aria-hidden="true" />
              Delete Permanently
            </button>
          </div>
        </div>
      ) : null}

      <Alert>{actionError}</Alert>

      <form className="card card__body" onSubmit={handleSubmit}>
        <label htmlFor="title">Title</label>
        <input
          id="title"
          type="text"
          value={title}
          maxLength={200}
          placeholder="A short title"
          onChange={(event) => setTitle(event.target.value)}
          disabled={busy || readOnly}
        />

        <label htmlFor="category">Category</label>
        <select
          id="category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          disabled={busy || readOnly}
        >
          <option value="">{NO_CATEGORY_LABEL}</option>
          {CATEGORIES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <label htmlFor="note-tags-input">Tags</label>
        <TagSelector
          inputId="note-tags-input"
          tags={availableTags}
          selectedTagIds={selectedTagIds}
          onChange={setSelectedTagIds}
          onTagsChange={(nextTags) => setAvailableTags((current) => mergeTagLists(current, nextTags))}
          loading={tagsLoading}
          loadError={tagsError}
          disabled={busy || readOnly}
          readOnly={readOnly}
        />
        {tagsError && !readOnly ? (
          <button
            type="button"
            className="btn btn--ghost btn--small tag-selector__retry"
            onClick={() => loadTags()}
            disabled={tagsLoading}
          >
            Retry loading tags
          </button>
        ) : null}

        <label id="content-editor-label">Content</label>
        <NoteEditor value={content} onChange={handleContentChange} disabled={busy || readOnly} />

        <Alert>{error}</Alert>

        {readOnly ? (
          <div className="page__actions">
            <Link className="btn btn--ghost" to={backTo}>
              {backLabel}
            </Link>
          </div>
        ) : (
          <div className="page__actions">
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {saving ? "Saving..." : "Save note"}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => navigate("/")}
              disabled={busy}
            >
              Cancel
            </button>
            {!isNew ? (
              <>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() =>
                    runLifecycleAction(
                      "archive",
                      () => setNoteArchived(id, true),
                      "/archive",
                      "Note archived",
                    )
                  }
                  disabled={busy}
                >
                  <Archive size={16} aria-hidden="true" />
                  {pendingAction === "archive" ? "Archiving..." : "Archive"}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--danger-ghost"
                  onClick={() => setConfirmAction("trash")}
                  disabled={busy}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Move to Trash
                </button>
              </>
            ) : null}
          </div>
        )}
      </form>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction === "permanent" ? "Delete permanently?" : "Move this note to Trash?"}
        message={
          confirmAction === "permanent"
            ? `"${title}" will be permanently deleted. This cannot be undone.`
            : `"${title}" will be moved to Trash. You can restore it later.`
        }
        confirmLabel={confirmAction === "permanent" ? "Delete Permanently" : "Move to Trash"}
        busy={Boolean(pendingAction)}
        onConfirm={handleConfirmDanger}
        onCancel={() => setConfirmAction(null)}
      />

      <Toast message={toast?.message ?? ""} onDismiss={dismissToast} />
    </main>
  );
}
