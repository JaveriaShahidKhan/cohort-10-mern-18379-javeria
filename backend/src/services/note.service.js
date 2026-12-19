// Notes rules: sanitising rich text, keeping every query scoped to the owner and
// turning "not yours" into 404 so note ids cannot be probed.
const sanitizeHtml = require("sanitize-html");
const AppError = require("../utils/AppError");
const { CATEGORIES, DEFAULT_CATEGORY } = require("../constants/categories");
const noteRepository = require("../repositories/note.repository");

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

function list(userId, { search, category } = {}) {
  return noteRepository.findAllByUser(userId, search, category || undefined);
}

async function getOne(userId, id) {
  const note = await noteRepository.findOneByUser(id, userId);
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

module.exports = { list, getOne, getStats, create, update, remove, setPinned, sanitizeContent };
