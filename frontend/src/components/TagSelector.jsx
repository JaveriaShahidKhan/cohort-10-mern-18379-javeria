import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Plus, Tag as TagIcon, X } from "lucide-react";
import { apiErrorMessage } from "../api/axiosInstance";
import { createTag } from "../api/tags.api";
import { tagTone } from "../utils/tagTone";

const MAX_TAG_LENGTH = 40;

// Compact multi-select tag picker used in the note editor. It can create a new
// tag inline (persisted through the API) and exposes the chosen ids to the
// editor, which saves them with the note in one request.
export default function TagSelector({
  tags = [],
  selectedTagIds = [],
  onChange = () => {},
  onTagsChange = () => {},
  loading = false,
  loadError = "",
  disabled = false,
  readOnly = false,
  inputId,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const listId = useId();

  const selectedSet = new Set(selectedTagIds.map(Number));
  const selectedTags = selectedTagIds
    .map((id) => tags.find((tag) => Number(tag.id) === Number(id)))
    .filter(Boolean);

  const trimmed = query.replace(/\s+/g, " ").trim();
  const lower = trimmed.toLowerCase();
  const matches = tags
    .filter((tag) => !lower || tag.name.toLowerCase().includes(lower))
    .sort((a, b) => a.name.localeCompare(b.name));
  const exactExists = tags.some((tag) => tag.name.toLowerCase() === lower);
  const canCreate = Boolean(trimmed) && trimmed.length <= MAX_TAG_LENGTH && !exactExists;
  const options = canCreate ? [...matches, { id: "create", name: trimmed, create: true }] : matches;

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function toggleTag(tagId) {
    const numericId = Number(tagId);
    if (selectedSet.has(numericId)) {
      onChange(selectedTagIds.filter((id) => Number(id) !== numericId));
    } else {
      onChange([...selectedTagIds.map(Number), numericId]);
    }
    setQuery("");
    inputRef.current?.focus();
  }

  async function handleCreate() {
    if (!canCreate || creating) return;
    setCreating(true);
    setCreateError("");
    try {
      const created = await createTag(trimmed);
      const nextTags = [...tags.filter((tag) => Number(tag.id) !== Number(created.id)), created].sort(
        (a, b) => a.name.localeCompare(b.name),
      );
      onTagsChange(nextTags);
      onChange([...new Set([...selectedTagIds.map(Number), Number(created.id)])]);
      setQuery("");
      setOpen(false);
    } catch (requestError) {
      setCreateError(apiErrorMessage(requestError));
    } finally {
      setCreating(false);
    }
  }

  function chooseOption(option) {
    if (!option) return;
    if (option.create) {
      handleCreate();
      return;
    }
    toggleTag(option.id);
  }

  function handleInputKeyDown(event) {
    if (readOnly || disabled) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (options.length ? (index + 1) % options.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (options.length ? (index - 1 + options.length) % options.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (options.length > 0) chooseOption(options[Math.min(activeIndex, options.length - 1)]);
      else if (canCreate) handleCreate();
    } else if (event.key === "Backspace" && !query && selectedTagIds.length > 0) {
      onChange(selectedTagIds.slice(0, -1));
    }
  }

  if (readOnly) {
    return (
      <div className="tag-selector tag-selector--readonly">
        {selectedTags.length > 0 ? (
          <ul className="tag-selector__chips" aria-label="Tags on this note">
            {selectedTags.map((tag) => (
              <li className="tag-chip" key={tag.id}>
                <span className={`tag-dot tag-dot--${tagTone(tag.id)}`} aria-hidden="true" />
                <span>{tag.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tag-selector__empty">No tags</p>
        )}
      </div>
    );
  }

  return (
    <div className="tag-selector" ref={rootRef}>
      <div
        className={`tag-selector__box${open ? " tag-selector__box--open" : ""}`}
        onClick={() => {
          if (!disabled) inputRef.current?.focus();
        }}
      >
        <TagIcon size={15} className="tag-selector__icon" aria-hidden="true" />
        <ul className="tag-selector__chips" aria-label="Selected tags">
          {selectedTags.map((tag) => (
            <li className="tag-chip tag-chip--removable" key={tag.id}>
              <span className={`tag-dot tag-dot--${tagTone(tag.id)}`} aria-hidden="true" />
              <span>{tag.name}</span>
              <button
                type="button"
                className="tag-chip__remove"
                aria-label={`Remove ${tag.name} tag`}
                title={`Remove ${tag.name}`}
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleTag(tag.id);
                }}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          className="tag-selector__input"
          value={query}
          placeholder={selectedTagIds.length === 0 ? "Add tags..." : "Add another tag..."}
          aria-label="Add tags"
          autoComplete="off"
          maxLength={MAX_TAG_LENGTH}
          disabled={disabled || creating}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setCreateError("");
            setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
        />
      </div>

      {open ? (
        <div className="tag-selector__dropdown" id={listId} role="listbox" aria-label="Available tags">
          {loading ? <p className="tag-selector__hint">Loading tags...</p> : null}
          {loadError ? (
            <p className="tag-selector__hint tag-selector__hint--error" role="alert">
              <AlertCircle size={14} aria-hidden="true" />
              {loadError}
            </p>
          ) : null}
          {!loading && !loadError && options.length === 0 ? (
            <p className="tag-selector__hint">No tags match. Type a name to create one.</p>
          ) : null}
          {!loading
            ? options.map((option, index) => {
                const isCreate = Boolean(option.create);
                const selected = !isCreate && selectedSet.has(Number(option.id));
                return (
                  <button
                    key={isCreate ? "create" : option.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`tag-selector__option${index === activeIndex ? " tag-selector__option--active" : ""}${
                      selected ? " tag-selector__option--selected" : ""
                    }`}
                    disabled={creating}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => chooseOption(option)}
                  >
                    {isCreate ? (
                      <>
                        <Plus size={15} aria-hidden="true" />
                        <span>
                          Create &ldquo;{option.name}&rdquo;
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={`tag-dot tag-dot--${tagTone(option.id)}`} aria-hidden="true" />
                        <span className="tag-selector__option-name">{option.name}</span>
                        {selected ? <span className="tag-selector__check">Selected</span> : null}
                      </>
                    )}
                  </button>
                );
              })
            : null}
          {createError ? (
            <p className="tag-selector__hint tag-selector__hint--error" role="alert">
              <AlertCircle size={14} aria-hidden="true" />
              {createError}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
