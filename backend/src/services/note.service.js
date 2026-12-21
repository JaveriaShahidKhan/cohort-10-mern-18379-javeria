// Notes rules: sanitising rich text, keeping every query scoped to the owner and
// turning "not yours" into 404 so note ids cannot be probed. Archive and Trash
// are soft states on the note; only an explicit permanent-delete action removes
// a row from the database.
const sanitizeHtml = require("sanitize-html");
const AppError = require("../utils/AppError");
const { hasMeaningfulContent } = require("../utils/noteContent");
const { CATEGORIES } = require("../constants/categories");
const noteRepository = require("../repositories/note.repository");
const favoriteRepository = require("../repositories/favorite.repository");
const recentNoteRepository = require("../repositories/recentNote.repository");
const tagRepository = require("../repositories/tag.repository");
const { normalizeTagName } = require("./tag.service");

const ALLOWED_TAGS = [
  "p", "b", "i", "u", "strong", "em",
  "ul", "ol", "li", "h1", "h2", "h3",
  "a", "br", "blockquote", "code", "pre",
];

const SANITIZE_OPTIONS = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: { a: ["href", "title", "target", "rel"] },
  allowedSchemes: ["http", "https", "mailto"],
};

const BULK_ACTIONS = ["archive", "unarchive", "trash", "restore", "delete"];
const MAX_TAGS_PER_NOTE = 50;
const MAX_IMPORT_NOTES = 500;
const MAX_IMPORT_TAGS_PER_NOTE = 50;

// tagIds is optional on note writes: omitted means "leave tags untouched" on
// update and "no tags" on create. Empty array clears a note's tags.
function normalizeTagIds(raw, { fromQuery = false } = {}) {
  if (raw === undefined) return undefined;

  let values;
  if (fromQuery) {
    if (raw === null || raw === "") return undefined;
    const joined = Array.isArray(raw) ? raw.join(",") : String(raw);
    if (!joined.trim()) return undefined;
    values = joined.split(",").map((value) => value.trim()).filter(Boolean);
    if (values.length === 0) return undefined;
  } else {
    if (!Array.isArray(raw)) throw AppError.badRequest("tagIds must be an array of positive tag ids");
    values = raw;
  }

  const ids = [];
  for (const value of values) {
    const id = typeof value === "number" ? value : Number(value);
    if (!Number.isInteger(id) || id < 1) {
      throw AppError.badRequest("tagIds must contain positive integer ids");
    }
    if (!ids.includes(id)) ids.push(id);
  }

  if (ids.length > MAX_TAGS_PER_NOTE) {
    throw AppError.badRequest(`tagIds can include at most ${MAX_TAGS_PER_NOTE} tags`);
  }
  return ids;
}

async function assertOwnedTags(userId, tagIds, options = {}) {
  if (tagIds.length === 0) return;
  const owned = await tagRepository.findByIdsForUser(tagIds, userId, options);
  if (owned.length !== tagIds.length) {
    throw AppError.notFound("One or more tags were not found");
  }
}

function sanitizeContent(content) {
  return sanitizeHtml(content ?? "", SANITIZE_OPTIONS);
}

function normalizeCategory(category) {
  // No category is a real choice, not an instruction to pick a default.
  if (category === undefined || category === null || category === "") return null;
  if (!CATEGORIES.includes(category)) {
    throw AppError.badRequest(`category must be one of: ${CATEGORIES.join(", ")}`);
  }
  return category;
}

function serializeNote(note, overrides = {}) {
  const plain = typeof note?.toJSON === "function" ? note.toJSON() : { ...note };
  return { ...plain, ...overrides };
}

function isTrashed(note) {
  return Boolean(note?.trashedAt);
}

function isArchived(note) {
  return Boolean(note?.archivedAt);
}

async function list(userId, { search, category, tagIds } = {}) {
  const parsedTagIds = normalizeTagIds(tagIds, { fromQuery: true });
  if (!parsedTagIds || parsedTagIds.length === 0) {
    return noteRepository.findAllByUser(userId, search, category || undefined);
  }

  // Filtering by another user's tag id is rejected rather than silently empty.
  await assertOwnedTags(userId, parsedTagIds);
  return noteRepository.findAllByUser(userId, search, category || undefined, parsedTagIds);
}

function listArchived(userId, { search, category } = {}) {
  return noteRepository.findArchivedByUser(userId, search, category || undefined);
}

function listTrash(userId, { search, category } = {}) {
  return noteRepository.findTrashedByUser(userId, search, category || undefined);
}

async function getOne(userId, id) {
  const note = await noteRepository.findOneByUser(id, userId, { includeFavorite: true });
  if (!note) throw AppError.notFound("Note not found");
  return note;
}

async function create(userId, { title, content, category, tagIds }) {
  const parsedTagIds = normalizeTagIds(tagIds);
  const trimmedTitle = typeof title === "string" ? title.trim() : "";
  if (!trimmedTitle) throw AppError.badRequest("title is required");
  if (trimmedTitle.length > 200) throw AppError.badRequest("title must be 1 to 200 characters");
  const normalizedCategory = normalizeCategory(category);
  const sanitizedContent = sanitizeContent(content);
  if (!hasMeaningfulContent(sanitizedContent)) throw AppError.badRequest("content is required");

  const values = {
    userId,
    title: trimmedTitle,
    content: sanitizedContent,
    category: normalizedCategory,
  };

  if (!parsedTagIds || parsedTagIds.length === 0) {
    return noteRepository.create(values);
  }

  const noteId = await noteRepository.withTransaction(async (transaction) => {
    await assertOwnedTags(userId, parsedTagIds, { transaction });
    const created = await noteRepository.create(values, { transaction });
    await noteRepository.replaceTags(created.id, parsedTagIds, transaction);
    return created.id;
  });

  return getOne(userId, noteId);
}

async function update(userId, id, values) {
  const note = await getOne(userId, id);
  if (isTrashed(note)) throw AppError.conflict("Restore this note from Trash before editing");
  if (isArchived(note)) throw AppError.conflict("Unarchive this note before editing");

  const patch = {};
  const parsedTagIds = normalizeTagIds(values.tagIds);

  // Validate the note's resulting state, not just the fields sent: a partial
  // update must not leave a note with an empty title or empty HTML content.
  const nextTitle = values.title !== undefined ? values.title.trim() : (note.title ?? "").trim();
  if (!nextTitle) throw AppError.badRequest("title is required");
  if (nextTitle.length > 200) throw AppError.badRequest("title must be 1 to 200 characters");
  const nextContent = values.content !== undefined ? sanitizeContent(values.content) : (note.content ?? "");
  if (!hasMeaningfulContent(nextContent)) throw AppError.badRequest("content is required");

  if (values.title !== undefined) patch.title = nextTitle;
  if (values.content !== undefined) patch.content = nextContent;
  if (values.category !== undefined) patch.category = normalizeCategory(values.category);

  if (parsedTagIds === undefined) return noteRepository.update(note, patch);

  await noteRepository.withTransaction(async (transaction) => {
    await assertOwnedTags(userId, parsedTagIds, { transaction });
    if (Object.keys(patch).length > 0) await noteRepository.update(note, patch, { transaction });
    await noteRepository.replaceTags(note.id, parsedTagIds, transaction);
  });

  return getOne(userId, id);
}

async function trash(userId, id) {
  const note = await getOne(userId, id);
  if (isTrashed(note)) return serializeNote(note);

  const updated = await noteRepository.setTrashed(note);
  return serializeNote(updated);
}

// The existing DELETE /notes/:id contract is preserved but is now a soft
// delete: it moves an owned active or archived note to Trash. Permanent removal
// requires permanentRemove().
async function remove(userId, id) {
  return trash(userId, id);
}

async function permanentRemove(userId, id) {
  const note = await getOne(userId, id);
  if (!isTrashed(note)) throw AppError.conflict("Only notes in Trash can be permanently deleted");

  await noteRepository.remove(note);
  return serializeNote(note);
}

async function archive(userId, id, archived) {
  const note = await getOne(userId, id);
  if (isTrashed(note)) throw AppError.conflict("Restore this note from Trash before archiving or unarchiving it");

  if (archived === isArchived(note)) return serializeNote(note);

  const updated = await noteRepository.setArchived(note, archived);
  return serializeNote(updated);
}

async function restore(userId, id) {
  const note = await getOne(userId, id);
  if (!isTrashed(note)) throw AppError.conflict("Only notes in Trash can be restored");

  const updated = await noteRepository.restore(note);
  return serializeNote(updated);
}

async function emptyTrash(userId) {
  const deletedCount = await noteRepository.emptyTrash(userId);
  return { deletedCount };
}

// Bulk actions validate every id and required state inside one transaction, so
// a mixed or stale selection cannot leave a partial update behind.
async function bulkAction(userId, { ids, action }) {
  if (!BULK_ACTIONS.includes(action)) {
    throw AppError.badRequest(`action must be one of: ${BULK_ACTIONS.join(", ")}`);
  }

  const uniqueIds = [...new Set(ids)];

  return noteRepository.withTransaction(async (transaction) => {
    const notes = await noteRepository.findManyByUserForUpdate(uniqueIds, userId, transaction);

    if (notes.length !== uniqueIds.length) {
      throw AppError.notFound("One or more notes were not found");
    }

    const now = new Date();

    if (action === "archive" || action === "unarchive") {
      if (notes.some(isTrashed)) {
        throw AppError.conflict("Restore notes from Trash before archiving or unarchiving them");
      }

      const archived = action === "archive";
      const targets = notes.filter((note) => isArchived(note) !== archived);
      if (targets.length > 0) {
        await noteRepository.bulkSetArchived(
          targets.map((note) => note.id),
          userId,
          archived ? now : null,
          transaction,
        );
      }
      return { action, affectedCount: targets.length, ids: uniqueIds };
    }

    if (action === "trash") {
      const targets = notes.filter((note) => !isTrashed(note));
      if (targets.length > 0) {
        await noteRepository.bulkSetTrashed(
          targets.map((note) => note.id),
          userId,
          now,
          transaction,
        );
      }
      return { action, affectedCount: targets.length, ids: uniqueIds };
    }

    if (action === "restore") {
      if (notes.some((note) => !isTrashed(note))) {
        throw AppError.conflict("Only notes in Trash can be restored");
      }

      await noteRepository.bulkRestore(uniqueIds, userId, transaction);
      return { action, affectedCount: uniqueIds.length, ids: uniqueIds };
    }

    // action === "delete" (permanent)
    if (notes.some((note) => !isTrashed(note))) {
      throw AppError.conflict("Only notes in Trash can be permanently deleted");
    }

    await noteRepository.bulkRemove(uniqueIds, userId, transaction);
    return { action, affectedCount: uniqueIds.length, ids: uniqueIds };
  });
}

// Ownership is checked the same way as every other note action: another user's
// note is a 404, never a 403. Archived and trashed notes are not part of the
// active workspace, so pinning them is rejected.
async function setPinned(userId, id, pinned) {
  const note = await getOne(userId, id);
  if (isTrashed(note) || isArchived(note)) {
    throw AppError.conflict("Only active notes can be pinned");
  }
  return noteRepository.setPinned(note, pinned);
}

function getStats(userId) {
  return noteRepository.countByUser(userId);
}

// Favorites are looked up only for the authenticated user; the note join is
// scoped to the same user as a second line of defence.
async function listFavorites(userId, { search, category } = {}) {
  const favorites = await favoriteRepository.findByUser(userId, {
    search,
    category: category || undefined,
  });

  return favorites.map((favorite) => serializeNote(favorite.note, { isFavorite: true }));
}

async function setFavorite(userId, id, favorite) {
  const note = await getOne(userId, id);
  if (isTrashed(note) || isArchived(note)) {
    throw AppError.conflict("Only active notes can be favorited");
  }

  if (favorite) await favoriteRepository.add(userId, id);
  else await favoriteRepository.remove(userId, id);

  return serializeNote(note, { isFavorite: Boolean(favorite) });
}

// Recent activity is returned in last-viewed order. Notes are joined with an
// ownership filter, so a deleted or otherwise inaccessible note is excluded.
async function listRecent(userId, { search, category } = {}) {
  const rows = await recentNoteRepository.findByUser(userId, {
    search,
    category: category || undefined,
  });

  return rows.map((row) => {
    const note = serializeNote(row.note, {
      isFavorite: Boolean(row.note?.favorite || row.note?.isFavorite),
    });
    return { ...note, lastViewedAt: row.viewedAt };
  });
}

// Tracking verifies ownership first, so opening a missing or someone else's note
// can never record activity. Only active notes belong in Recent; reopening
// updates the single existing row.
async function recordView(userId, id) {
  const note = await noteRepository.findOneByUser(id, userId);
  if (!note || isTrashed(note)) throw AppError.notFound("Note not found");
  if (isArchived(note)) throw AppError.conflict("Archived notes are not tracked in Recent");

  const view = await recentNoteRepository.recordView(userId, id);
  return { noteId: id, lastViewedAt: view.viewedAt };
}

// Export is a portable JSON snapshot of the authenticated user's own notes and
// tag names. It intentionally omits ids, user_id and account fields. Archived
// and trashed notes are included; importing always creates new active notes.
async function exportNotes(userId) {
  const rows = await noteRepository.findAllByUserForExport(userId);

  const notes = rows.map((row) => {
    const note = typeof row.toJSON === "function" ? row.toJSON() : { ...row };
    return {
      title: note.title,
      content: note.content ?? "",
      category: note.category,
      pinned: Boolean(note.pinned),
      tags: (note.tags || []).map((tag) => tag.name),
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      archivedAt: note.archivedAt ?? null,
      trashedAt: note.trashedAt ?? null,
    };
  });

  return {
    app: "Notemind",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    noteCount: notes.length,
    notes,
  };
}

function parseImportNotes(payload) {
  let rawNotes;
  if (Array.isArray(payload)) rawNotes = payload;
  else if (payload && typeof payload === "object" && Array.isArray(payload.notes)) rawNotes = payload.notes;
  else throw AppError.badRequest("JSON must contain a notes array");

  if (rawNotes.length > MAX_IMPORT_NOTES) {
    throw AppError.badRequest(`You can import at most ${MAX_IMPORT_NOTES} notes at a time`);
  }
  return rawNotes;
}

function validateImportNote(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "Note must be an object" };
  }

  const errors = [];
  let title;
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    errors.push("title is required");
  } else if (raw.title.trim().length > 200) {
    errors.push("title must be 1 to 200 characters");
  } else {
    title = raw.title.trim();
  }

  let content = "";
  if (raw.content === undefined || raw.content === null) {
    errors.push("content is required");
  } else if (typeof raw.content !== "string") {
    errors.push("content must be text");
  } else {
    content = sanitizeContent(raw.content);
    if (!hasMeaningfulContent(content)) errors.push("content is required");
  }

  let category = null;
  if (raw.category !== undefined && raw.category !== null && raw.category !== "") {
    if (typeof raw.category !== "string" || !CATEGORIES.includes(raw.category)) {
      errors.push(`category must be one of: ${CATEGORIES.join(", ")}`);
    } else {
      category = raw.category;
    }
  }

  let pinned = false;
  if (raw.pinned !== undefined) {
    if (typeof raw.pinned !== "boolean") errors.push("pinned must be true or false");
    else pinned = raw.pinned;
  }

  const tagNames = [];
  const seenTags = new Set();
  if (raw.tags !== undefined) {
    if (!Array.isArray(raw.tags)) {
      errors.push("tags must be an array of tag names");
    } else if (raw.tags.length > MAX_IMPORT_TAGS_PER_NOTE) {
      errors.push(`a note can include at most ${MAX_IMPORT_TAGS_PER_NOTE} tags`);
    } else {
      for (const rawTag of raw.tags) {
        try {
          const parsed = normalizeTagName(rawTag);
          if (!seenTags.has(parsed.normalizedName)) {
            seenTags.add(parsed.normalizedName);
            tagNames.push(parsed.name);
          }
        } catch (error) {
          errors.push(error.message || "invalid tag");
          break;
        }
      }
    }
  }

  if (errors.length > 0) return { error: errors.join("; ") };
  return { value: { title, content, category, pinned, tagNames } };
}

// Every valid note is created for the authenticated user as a new note; ids,
// userId and other ownership fields in the uploaded JSON are ignored. Invalid
// items are reported per index while valid items are inserted in one transaction.
async function importNotes(userId, payload) {
  const rawNotes = parseImportNotes(payload);
  const valid = [];
  const errors = [];

  rawNotes.forEach((raw, index) => {
    const result = validateImportNote(raw);
    if (result.error) errors.push({ index, message: result.error });
    else valid.push({ index, ...result.value });
  });

  if (valid.length > 0) {
    await noteRepository.withTransaction(async (transaction) => {
      const tagCache = new Map();

      for (const item of valid) {
        const note = await noteRepository.create(
          {
            userId,
            title: item.title,
            content: item.content,
            category: item.category,
            pinned: item.pinned,
          },
          { transaction },
        );

        const tagIds = [];
        for (const name of item.tagNames) {
          const normalizedName = name.toLowerCase();
          let tag = tagCache.get(normalizedName);
          if (!tag) {
            tag = await tagRepository.findByNormalizedName(userId, normalizedName, { transaction });
            if (!tag) {
              tag = await tagRepository.create(
                { userId, name, normalizedName },
                { transaction },
              );
            }
            tagCache.set(normalizedName, tag);
          }
          if (!tagIds.includes(tag.id)) tagIds.push(tag.id);
        }

        if (tagIds.length > 0) {
          await noteRepository.replaceTags(note.id, tagIds, transaction);
        }
      }
    });
  }

  return {
    importedCount: valid.length,
    failedCount: errors.length,
    totalCount: rawNotes.length,
    errors,
  };
}

module.exports = {
  list,
  listArchived,
  listTrash,
  normalizeTagIds,
  getOne,
  getStats,
  create,
  update,
  remove,
  trash,
  permanentRemove,
  archive,
  restore,
  emptyTrash,
  bulkAction,
  setPinned,
  listFavorites,
  setFavorite,
  listRecent,
  recordView,
  exportNotes,
  importNotes,
  sanitizeContent,
  BULK_ACTIONS,
};
