const router = require("express").Router();
const { body, param, query } = require("express-validator");
const validate = require("../middleware/validate.middleware");
const protect = require("../middleware/auth.middleware");
const noteController = require("../controllers/note.controller");
const { CATEGORIES } = require("../constants/categories");
const { hasMeaningfulContent } = require("../utils/noteContent");

// Every notes route requires a valid token; ownership is enforced in the service.
router.use(protect);

const idRule = [param("id").isInt({ min: 1 }).withMessage("id must be a positive integer")];

const tagIdsRules = [
  body("tagIds")
    .optional()
    .isArray({ max: 50 })
    .withMessage("tagIds must be an array of up to 50 tag ids")
    .bail()
    .custom((ids) => {
      if (new Set(ids).size !== ids.length) throw new Error("tagIds must be unique");
      for (const id of ids) {
        if (typeof id !== "number" || !Number.isInteger(id) || id < 1) {
          throw new Error("each tag id must be a positive integer");
        }
      }
      return true;
    }),
];

const createRules = [
  body("title")
    .exists({ values: "falsy" })
    .withMessage("title is required")
    .bail()
    .isString()
    .withMessage("title must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("title must be 1 to 200 characters"),
  body("content")
    .exists({ values: "null" })
    .withMessage("content is required")
    .bail()
    .isString()
    .withMessage("content must be text")
    .bail()
    .custom((value) => {
      if (!hasMeaningfulContent(value)) throw new Error("content is required");
      return true;
    }),
  body("category")
    .optional({ values: "null" })
    .isString()
    .withMessage("category must be text")
    .bail()
    .custom((value) => {
      if (value !== "" && !CATEGORIES.includes(value)) {
        throw new Error(`category must be one of: ${CATEGORIES.join(", ")}`);
      }
      return true;
    }),
  ...tagIdsRules,
];

const updateRules = [
  ...idRule,
  body("title")
    .optional()
    .isString()
    .withMessage("title must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("title must be 1 to 200 characters"),
  body("content")
    .optional()
    .isString()
    .withMessage("content must be text")
    .bail()
    .custom((value) => {
      if (!hasMeaningfulContent(value)) throw new Error("content is required");
      return true;
    }),
  body("category")
    .optional({ values: "null" })
    .isString()
    .withMessage("category must be text")
    .bail()
    .custom((value) => {
      if (value !== "" && !CATEGORIES.includes(value)) {
        throw new Error(`category must be one of: ${CATEGORIES.join(", ")}`);
      }
      return true;
    }),
  ...tagIdsRules,
  body().custom((value) => {
    if (
      value.title === undefined &&
      value.content === undefined &&
      value.category === undefined &&
      value.tagIds === undefined
    ) {
      throw new Error("provide at least one of: title, content, category, tagIds");
    }
    return true;
  }),
];

const searchRules = [
  query("search").optional().isString().withMessage("search must be text").trim().isLength({ max: 200 }),
  query("category")
    .optional()
    .isIn(CATEGORIES)
    .withMessage(`category must be one of: ${CATEGORIES.join(", ")}`),
  query("tagIds")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("tagIds must be a comma-separated list of positive integers")
    .bail()
    .matches(/^\d+(,\d+)*$/)
    .withMessage("tagIds must be a comma-separated list of positive integers")
    .bail()
    .custom((value) => {
      if (value.split(",").length > 50) throw new Error("tagIds can include at most 50 tags");
      return true;
    }),
];

const pinRules = [
  ...idRule,
  body("pinned")
    .exists({ values: "null" })
    .withMessage("pinned is required")
    .bail()
    .isBoolean()
    .withMessage("pinned must be true or false")
    .toBoolean(),
];

const favoriteRules = [
  ...idRule,
  body("favorite")
    .exists({ values: "null" })
    .withMessage("favorite is required")
    .bail()
    .isBoolean()
    .withMessage("favorite must be true or false")
    .toBoolean(),
];

const archiveRules = [
  ...idRule,
  body("archived")
    .exists({ values: "null" })
    .withMessage("archived is required")
    .bail()
    .isBoolean()
    .withMessage("archived must be true or false")
    .toBoolean(),
];

const bulkRules = [
  body("action")
    .exists({ values: "null" })
    .withMessage("action is required")
    .bail()
    .isIn(["archive", "unarchive", "trash", "restore", "delete"])
    .withMessage("action must be one of: archive, unarchive, trash, restore, delete"),
  body("ids")
    .exists({ values: "null" })
    .withMessage("ids is required")
    .bail()
    .isArray({ min: 1, max: 100 })
    .withMessage("ids must be an array of 1 to 100 note ids")
    .bail()
    .custom((ids) => {
      if (new Set(ids).size !== ids.length) throw new Error("ids must be unique");
      return true;
    }),
  body("ids.*").isInt({ min: 1 }).withMessage("each id must be a positive integer").toInt(),
];

// Literal paths ("/stats", "/favorites", "/recent", "/archive", "/trash",
// "/bulk") must be declared before "/:id", otherwise Express matches them as
// an id and id validation rejects them.
router.get("/", validate(searchRules), noteController.list);
router.get("/stats", noteController.stats);
router.get("/export", noteController.exportNotes);
router.post("/import", noteController.importNotes);
router.get("/favorites", validate(searchRules), noteController.favorites);
router.get("/recent", validate(searchRules), noteController.recent);
router.get("/archive", validate(searchRules), noteController.archived);
router.get("/trash", validate(searchRules), noteController.trashList);
router.post("/bulk", validate(bulkRules), noteController.bulk);
router.delete("/trash", noteController.emptyTrash);
router.get("/:id", validate(idRule), noteController.getOne);
router.post("/", validate(createRules), noteController.create);
router.put("/:id", validate(updateRules), noteController.update);
router.patch("/:id/pin", validate(pinRules), noteController.pin);
router.patch("/:id/favorite", validate(favoriteRules), noteController.favorite);
router.patch("/:id/archive", validate(archiveRules), noteController.archive);
router.patch("/:id/trash", validate(idRule), noteController.trash);
router.patch("/:id/restore", validate(idRule), noteController.restore);
router.post("/:id/view", validate(idRule), noteController.view);
router.delete("/:id/permanent", validate(idRule), noteController.permanentRemove);
router.delete("/:id", validate(idRule), noteController.remove);

module.exports = router;
