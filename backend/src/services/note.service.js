// Notes rules: sanitising rich text, keeping every query scoped to the owner and
// turning "not yours" into 404 so note ids cannot be probed.
const sanitizeHtml = require("sanitize-html");
const AppError = require("../utils/AppError");
const { CATEGORIES, DEFAULT_CATEGORY } = require("../constants/categories");
const noteRepository = require("../repositories/note.repository");
const favoriteRepository = require("../repositories/favorite.repository");
const recentNoteRepository = require("../repositories/recentNote.repository");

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

function sanitizeContent(content) {
  return sanitizeHtml(content ?? "", SANITIZE_OPTIONS);
}

function normalizeCategory(category) {
  if (category === undefined || category === null || category === "") return DEFAULT_CATEGORY;
  if (!CATEGORIES.includes(category)) {
    throw AppError.badRequest(`category must be one of: ${CATEGORIES.join(", ")}`);
  }
  return category;
}

function serializeNote(note, overrides = {}) {
  const plain = typeof note?.toJSON === "function" ? note.toJSON() : { ...note };
  return { ...plain, ...overrides };
}

function list(userId, { search, category } = {}) {
  return noteRepository.findAllByUser(userId, search, category || undefined);
}

async function getOne(userId, id) {
  const note = await noteRepository.findOneByUser(id, userId, { includeFavorite: true });
  if (!note) throw AppError.notFound("Note not found");
  return note;
}

function create(userId, { title, content, category }) {
  return noteRepository.create({
    userId,
    title: title.trim(),
    content: sanitizeContent(content),
    category: normalizeCategory(category),
  });
}

async function update(userId, id, values) {
  const note = await getOne(userId, id);
  const patch = {};

  if (values.title !== undefined) patch.title = values.title.trim();
  if (values.content !== undefined) patch.content = sanitizeContent(values.content);
  if (values.category !== undefined) patch.category = normalizeCategory(values.category);

  return noteRepository.update(note, patch);
}

async function remove(userId, id) {
  const note = await getOne(userId, id);
  await noteRepository.remove(note);
  return note;
}

// Ownership is checked the same way as every other note action: another user's
// note is a 404, never a 403.
async function setPinned(userId, id, pinned) {
  const note = await getOne(userId, id);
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
// can never record activity. Reopening updates the single existing row.
async function recordView(userId, id) {
  const note = await noteRepository.findOneByUser(id, userId);
  if (!note) throw AppError.notFound("Note not found");

  const view = await recentNoteRepository.recordView(userId, id);
  return { noteId: id, lastViewedAt: view.viewedAt };
}

module.exports = {
  list,
  getOne,
  getStats,
  create,
  update,
  remove,
  setPinned,
  listFavorites,
  setFavorite,
  listRecent,
  recordView,
  sanitizeContent,
};
