const express = require("express");
const { body, query, validationResult } = require("express-validator");
const protect = require("../middleware/auth.middleware");
const AppError = require("../utils/AppError");
const controller = require("../controllers/reminder.controller");

const router = express.Router();
router.use(protect);

const recurrenceValues = ["none", "daily", "weekly", "monthly", "custom"];

function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(AppError.badRequest("Validation failed", result.array()));
  }
  return next();
}

const createRules = [
  body("title").isString().trim().isLength({ min: 1, max: 200 }).withMessage("title must be 1 to 200 characters"),
  body("description").optional({ values: "null" }).isString().isLength({ max: 4000 }),
  body("remindAt").isISO8601().withMessage("remindAt must be a valid ISO date"),
  body("timezone").optional({ values: "falsy" }).isString().isLength({ max: 64 }),
  body("recurrence").optional({ values: "falsy" }).isIn(recurrenceValues),
  body("recurrenceInterval").optional({ values: "falsy" }).isInt({ min: 1, max: 365 }).toInt(),
  body("noteId").optional({ values: "null" }).isInt({ min: 1 }).toInt(),
];

const updateRules = [
  body("title").optional().isString().trim().isLength({ min: 1, max: 200 }),
  body("description").optional({ values: "null" }).isString().isLength({ max: 4000 }),
  body("remindAt").optional().isISO8601().withMessage("remindAt must be a valid ISO date"),
  body("timezone").optional().isString().isLength({ max: 64 }),
  body("recurrence").optional().isIn(recurrenceValues),
  body("recurrenceInterval").optional({ values: "null" }).isInt({ min: 1, max: 365 }).toInt(),
  body("noteId").optional({ values: "null" }).isInt({ min: 1 }).toInt(),
  body().custom((value) => {
    const fields = ["title", "description", "remindAt", "timezone", "recurrence", "recurrenceInterval", "noteId"];
    if (!fields.some((field) => value[field] !== undefined)) {
      throw new Error("provide at least one field to update");
    }
    return true;
  }),
];

router.get(
  "/",
  [
    query("search").optional().isString().isLength({ max: 200 }),
    query("scope").optional().isIn(["all", "upcoming", "overdue", "completed"]),
    query("start").optional().isISO8601(),
    query("end").optional().isISO8601(),
  ],
  validate,
  controller.list,
);

router.get(
  "/overview",
  [query("from").optional().isISO8601(), query("to").optional().isISO8601()],
  validate,
  controller.overview,
);

router.get("/:id", controller.getOne);
router.post("/", createRules, validate, controller.create);
router.put("/:id", updateRules, validate, controller.update);
router.patch(
  "/:id/complete",
  [body("completed").isBoolean().withMessage("completed must be true or false").toBoolean()],
  validate,
  controller.complete,
);
router.patch(
  "/:id/snooze",
  [body("minutes").isInt({ min: 1, max: 10080 }).withMessage("minutes must be between 1 and 10080").toInt()],
  validate,
  controller.snooze,
);
router.delete("/:id", controller.remove);

module.exports = router;
