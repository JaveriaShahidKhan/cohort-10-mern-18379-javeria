const router = require("express").Router();
const { body, param, query } = require("express-validator");
const validate = require("../middleware/validate.middleware");
const protect = require("../middleware/auth.middleware");
const noteController = require("../controllers/note.controller");
const { CATEGORIES } = require("../constants/categories");

// Every notes route requires a valid token; ownership is enforced in the service.
router.use(protect);

const idRule = [param("id").isInt({ min: 1 }).withMessage("id must be a positive integer")];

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
  body("content").optional({ values: "null" }).isString().withMessage("content must be text"),
  body("category")
    .optional({ values: "null" })
    .isString()
    .withMessage("category must be text")
    .bail()
    .isIn(CATEGORIES)
    .withMessage(`category must be one of: ${CATEGORIES.join(", ")}`),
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
  body("content").optional({ values: "null" }).isString().withMessage("content must be text"),
  body("category")
    .optional({ values: "null" })
    .isString()
    .withMessage("category must be text")
    .bail()
    .isIn(CATEGORIES)
    .withMessage(`category must be one of: ${CATEGORIES.join(", ")}`),
  body().custom((value) => {
    if (value.title === undefined && value.content === undefined && value.category === undefined) {
      throw new Error("provide at least one of: title, content, category");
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

// "/stats" must be declared before "/:id", otherwise Express matches "stats"
// as an id and the id validation rejects it.
router.get("/", validate(searchRules), noteController.list);
router.get("/stats", noteController.stats);
router.get("/:id", validate(idRule), noteController.getOne);
router.post("/", validate(createRules), noteController.create);
router.put("/:id", validate(updateRules), noteController.update);
router.patch("/:id/pin", validate(pinRules), noteController.pin);
router.delete("/:id", validate(idRule), noteController.remove);

module.exports = router;
