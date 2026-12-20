const logger = require("../config/logger");
const asyncHandler = require("../utils/asyncHandler");
const tagService = require("../services/tag.service");

const list = asyncHandler(async (req, res) => {
  const tags = await tagService.list(req.user.id, { search: req.query.search });
  res.json({ success: true, data: { tags } });
});

const create = asyncHandler(async (req, res) => {
  const tag = await tagService.create(req.user.id, req.body.name);
  logger.info({ userId: req.user.id, tagId: tag.id }, "tag created");
  res.status(201).json({ success: true, data: { tag } });
});

const rename = asyncHandler(async (req, res) => {
  const tag = await tagService.rename(req.user.id, Number(req.params.id), req.body.name);
  logger.info({ userId: req.user.id, tagId: tag.id }, "tag renamed");
  res.json({ success: true, data: { tag } });
});

const remove = asyncHandler(async (req, res) => {
  const result = await tagService.remove(req.user.id, Number(req.params.id));
  logger.info({ userId: req.user.id, tagId: result.id }, "tag deleted");
  res.json({ success: true, data: result });
});

module.exports = { list, create, rename, remove };
