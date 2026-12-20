const AppError = require("../utils/AppError");
const tagRepository = require("../repositories/tag.repository");

const MAX_TAG_NAME_LENGTH = 40;

// Display names keep the user's capitalization with runs of whitespace
// collapsed; normalizedName is the uniqueness key (case-insensitive).
function normalizeTagName(raw) {
  if (typeof raw !== "string") throw AppError.badRequest("name is required");
  const name = raw.replace(/\s+/g, " ").trim();
  if (!name) throw AppError.badRequest("name is required");
  if (name.length > MAX_TAG_NAME_LENGTH) {
    throw AppError.badRequest(`name must be 1 to ${MAX_TAG_NAME_LENGTH} characters`);
  }
  return { name, normalizedName: name.toLowerCase() };
}

function serializeTag(tag, noteCount = 0) {
  return { id: tag.id, name: tag.name, noteCount };
}

async function list(userId, { search } = {}) {
  const term = typeof search === "string" ? search.trim().toLowerCase() : "";
  const tags = await tagRepository.findAllByUser(userId, { search: term });
  const counts = await tagRepository.countActiveNotesByTagIds(
    userId,
    tags.map((tag) => tag.id),
  );
  return tags.map((tag) => serializeTag(tag, counts.get(Number(tag.id)) || 0));
}

async function create(userId, name) {
  const parsed = normalizeTagName(name);
  const existing = await tagRepository.findByNormalizedName(userId, parsed.normalizedName);
  if (existing) throw AppError.conflict("A tag with this name already exists");

  try {
    const tag = await tagRepository.create({ userId, ...parsed });
    return serializeTag(tag, 0);
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      throw AppError.conflict("A tag with this name already exists");
    }
    throw error;
  }
}

async function rename(userId, id, name) {
  const parsed = normalizeTagName(name);
  const tag = await tagRepository.findOneByUser(id, userId);
  if (!tag) throw AppError.notFound("Tag not found");

  const duplicate = await tagRepository.findByNormalizedName(userId, parsed.normalizedName);
  if (duplicate && Number(duplicate.id) !== Number(tag.id)) {
    throw AppError.conflict("A tag with this name already exists");
  }

  let updated;
  try {
    updated = (await tagRepository.update(tag, parsed)) || tag;
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      throw AppError.conflict("A tag with this name already exists");
    }
    throw error;
  }

  const saved = updated || tag;
  const counts = await tagRepository.countActiveNotesByTagIds(userId, [saved.id]);
  return serializeTag(saved, counts.get(Number(saved.id)) || 0);
}

async function remove(userId, id) {
  const tag = await tagRepository.findOneByUser(id, userId);
  if (!tag) throw AppError.notFound("Tag not found");

  await tagRepository.remove(tag);
  return { id: tag.id };
}

module.exports = { list, create, rename, remove, normalizeTagName, MAX_TAG_NAME_LENGTH };
