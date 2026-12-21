import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import Logo from "../components/Logo";
import TagDialog from "../components/TagDialog";
import { apiErrorMessage } from "../api/axiosInstance";
import { createTag, deleteTag, getTags, renameTag } from "../api/tags.api";
import { tagTone } from "../utils/tagTone";

const FLASH_DURATION_MS = 4000;

export default function Tags() {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [flash, setFlash] = useState("");
  const [actionError, setActionError] = useState("");

  const [dialog, setDialog] = useState(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTags = useCallback(async ({ signal } = {}) => {
    setLoading(true);
    setLoadError("");
    try {
      const list = await getTags();
      if (signal?.cancelled) return;
      setTags(Array.isArray(list) ? list : []);
    } catch (requestError) {
      if (signal?.cancelled) return;
      setTags([]);
      setLoadError(apiErrorMessage(requestError));
    } finally {
      if (!signal?.cancelled) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    loadTags({ signal });
    return () => {
      signal.cancelled = true;
    };
  }, [loadTags, reloadKey]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const filteredTags = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return tags;
    return tags.filter((tag) => tag.name.toLowerCase().includes(term));
  }, [tags, search]);

  function openCreateDialog() {
    setActionError("");
    setDialogError("");
    setDialog({ mode: "create" });
  }

  function openRenameDialog(tag) {
    setActionError("");
    setDialogError("");
    setDialog({ mode: "rename", tag });
  }

  function closeDialog() {
    if (dialogBusy) return;
    setDialog(null);
    setDialogError("");
  }

  async function handleDialogSubmit(name) {
    if (!dialog || dialogBusy) return;
    setDialogBusy(true);
    setDialogError("");
    setActionError("");

    try {
      if (dialog.mode === "create") {
        const created = await createTag(name);
        setTags((current) =>
          [...current.filter((tag) => Number(tag.id) !== Number(created.id)), created].sort(
            (a, b) => a.name.localeCompare(b.name) || Number(a.id) - Number(b.id),
          ),
        );
        setFlash(`Tag "${created.name}" created`);
      } else {
        const updated = await renameTag(dialog.tag.id, name);
        setTags((current) =>
          current
            .map((tag) => (Number(tag.id) === Number(updated.id) ? { ...tag, ...updated } : tag))
            .sort((a, b) => a.name.localeCompare(b.name) || Number(a.id) - Number(b.id)),
        );
        setFlash(`Tag renamed to "${updated.name}"`);
      }
      setDialog(null);
    } catch (requestError) {
      setDialogError(apiErrorMessage(requestError));
    } finally {
      setDialogBusy(false);
    }
  }

  function requestDelete(tag) {
    setActionError("");
    setPendingDelete(tag);
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setActionError("");
    try {
      await deleteTag(pendingDelete.id);
      setTags((current) => current.filter((tag) => Number(tag.id) !== Number(pendingDelete.id)));
      setFlash(`Tag "${pendingDelete.name}" deleted`);
      setPendingDelete(null);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const hasTags = tags.length > 0;
  const countLabel = loading
    ? "Loading tags..."
    : loadError
      ? "Tags unavailable"
      : `${tags.length} ${tags.length === 1 ? "tag" : "tags"}`;

  return (
    <main className="page tags-page">
      <header className="page__header tags-page__header">
        <div>
          <h1>Tags</h1>
          <p className="muted tags-page__count" aria-live="polite">
            {countLabel}
          </p>
        </div>
        <button type="button" className="btn btn--accent" onClick={openCreateDialog}>
          <Plus size={18} aria-hidden="true" />
          New tag
        </button>
      </header>

      <Alert tone="success">{flash}</Alert>
      <Alert>{actionError}</Alert>

      {hasTags ? (
        <div className="tags-page__search">
          <Search size={18} className="tags-page__search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search tags"
            aria-label="Search tags"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search ? (
            <button
              type="button"
              className="tags-page__search-clear"
              aria-label="Clear tag search"
              onClick={() => setSearch("")}
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {loading ? <Loader label="Loading your tags..." /> : null}

      {!loading && loadError ? (
        <section className="card empty">
          <h2>Could not load your tags</h2>
          <Alert>{loadError}</Alert>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        </section>
      ) : null}

      {!loading && !loadError && !hasTags ? (
        <section className="card empty tags-page__empty">
          <Logo variant="icon" size={56} className="empty__logo" />
          <h2>No tags yet</h2>
          <p className="muted">Create tags to group notes across categories.</p>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={openCreateDialog}>
              <Plus size={17} aria-hidden="true" />
              Create your first tag
            </button>
          </div>
        </section>
      ) : null}

      {!loading && !loadError && hasTags && filteredTags.length === 0 ? (
        <section className="card empty tags-page__empty">
          <Logo variant="icon" size={56} className="empty__logo" />
          <h2>No tags match &ldquo;{search.trim()}&rdquo;</h2>
          <p className="muted">Try another name or clear the search.</p>
          <div className="empty__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setSearch("")}>
              Clear search
            </button>
          </div>
        </section>
      ) : null}

      {!loading && !loadError && filteredTags.length > 0 ? (
        <section aria-label="Your tags">
          <ul className="tags-grid">
            {filteredTags.map((tag) => {
              const noteCount = Number(tag.noteCount) || 0;
              return (
                <li className="tag-card" key={tag.id}>
                  <Link
                    className="tag-card__link"
                    to={`/notes?tagIds=${tag.id}`}
                    title={`Browse notes tagged ${tag.name}`}
                  >
                    <span className={`tag-card__dot tag-dot--${tagTone(tag.id)}`} aria-hidden="true" />
                    <span className="tag-card__text">
                      <span className="tag-card__name">{tag.name}</span>
                      <span className="tag-card__count">
                        {noteCount} {noteCount === 1 ? "note" : "notes"}
                      </span>
                    </span>
                  </Link>
                  <div className="tag-card__actions">
                    <button
                      type="button"
                      className="tag-card__action"
                      aria-label={`Rename tag ${tag.name}`}
                      title="Rename tag"
                      onClick={() => openRenameDialog(tag)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="tag-card__action tag-card__action--danger"
                      aria-label={`Delete tag ${tag.name}`}
                      title="Delete tag"
                      onClick={() => requestDelete(tag)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <TagDialog
        open={Boolean(dialog)}
        mode={dialog?.mode ?? "create"}
        initialName={dialog?.tag?.name ?? ""}
        busy={dialogBusy}
        error={dialogError}
        onClose={closeDialog}
        onSubmit={handleDialogSubmit}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete "${pendingDelete.name}"?` : "Delete tag?"}
        message={
          pendingDelete
            ? `This tag will be removed from ${Number(pendingDelete.noteCount) || 0} ${
                Number(pendingDelete.noteCount) === 1 ? "note" : "notes"
              }. The notes themselves will not be deleted.`
            : ""
        }
        confirmLabel="Delete tag"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
      />
    </main>
  );
}
