const express = require("express");
const { body, query, validationResult } = require("express-validator");
const protect = require("../middleware/auth.middleware");
const AppError = require("../utils/AppError");
const controller = require("../controllers/notification.controller");

const router = express.Router();
router.use(protect);

function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(AppError.badRequest("Validation failed", result.array()));
  }
  return next();
}

router.get(
  "/",
  [
    query("unread").optional().isIn(["true", "false", "1", "0"]),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  validate,
  controller.list,
);

router.get("/preferences", controller.getPreferences);
router.patch(
  "/preferences",
  [
    body("notificationsEnabled").optional().isBoolean().withMessage("notificationsEnabled must be true or false").toBoolean(),
    body("notifyUpcoming").optional().isBoolean().withMessage("notifyUpcoming must be true or false").toBoolean(),
    body().custom((value) => {
      if (value.notificationsEnabled === undefined && value.notifyUpcoming === undefined) {
        throw new Error("provide at least one notification preference");
      }
      return true;
    }),
  ],
  validate,
  controller.updatePreferences,
);

router.post("/read-all", controller.markAllRead);
router.patch("/:id/read", controller.markRead);

module.exports = router;
