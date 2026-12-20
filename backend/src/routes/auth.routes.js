const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const { body } = require("express-validator");
const validate = require("../middleware/validate.middleware");
const protect = require("../middleware/auth.middleware");
const authController = require("../controllers/auth.controller");

// Brute force protection for the two endpoints that check a password.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts, please try again later" },
});

const signupRules = [
  body("name")
    .exists({ values: "falsy" })
    .withMessage("name is required")
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("name must be 2 to 100 characters"),
  body("email")
    .exists({ values: "falsy" })
    .withMessage("email is required")
    .bail()
    .trim()
    .isEmail()
    .withMessage("email must be a valid address")
    .normalizeEmail(),
  body("password")
    .exists({ values: "falsy" })
    .withMessage("password is required")
    .bail()
    .isLength({ min: 8 })
    .withMessage("password must be at least 8 characters")
    .matches(/[A-Za-z]/)
    .withMessage("password must contain a letter")
    .matches(/[0-9]/)
    .withMessage("password must contain a number"),
];

const loginRules = [
  body("email")
    .exists({ values: "falsy" })
    .withMessage("email is required")
    .bail()
    .trim()
    .isEmail()
    .withMessage("email must be a valid address")
    .normalizeEmail(),
  body("password").exists({ values: "falsy" }).withMessage("password is required"),
];

router.post("/signup", authLimiter, validate(signupRules), authController.signup);
router.post("/login", authLimiter, validate(loginRules), authController.login);
router.get("/me", protect, authController.me);

const updateMeRules = [
  body("name")
    .optional()
    .isString()
    .withMessage("name must be text")
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("name must be 2 to 100 characters"),
  body("email")
    .optional()
    .isString()
    .withMessage("email must be text")
    .bail()
    .trim()
    .isEmail()
    .withMessage("email must be a valid address")
    .bail()
    .isLength({ max: 150 })
    .withMessage("email must be at most 150 characters")
    .normalizeEmail(),
  body().custom((value) => {
    if (value.name === undefined && value.email === undefined) {
      throw new Error("provide at least one of: name, email");
    }
    return true;
  }),
];

const preferenceRules = [
  body("aiSuggestionsEnabled")
    .exists({ values: "null" })
    .withMessage("aiSuggestionsEnabled is required")
    .bail()
    .isBoolean()
    .withMessage("aiSuggestionsEnabled must be true or false")
    .toBoolean(),
];

const changePasswordRules = [
  body("currentPassword")
    .exists({ values: "falsy" })
    .withMessage("currentPassword is required")
    .bail()
    .isString()
    .withMessage("currentPassword must be text"),
  body("newPassword")
    .exists({ values: "falsy" })
    .withMessage("newPassword is required")
    .bail()
    .isString()
    .withMessage("newPassword must be text")
    .bail()
    .isLength({ min: 8 })
    .withMessage("newPassword must be at least 8 characters")
    .matches(/[A-Za-z]/)
    .withMessage("newPassword must contain a letter")
    .matches(/[0-9]/)
    .withMessage("newPassword must contain a number"),
];

const deleteMeRules = [
  body("password")
    .exists({ values: "falsy" })
    .withMessage("password is required")
    .bail()
    .isString()
    .withMessage("password must be text"),
];

router.patch("/me", protect, validate(updateMeRules), authController.updateMe);
router.patch("/preferences", protect, validate(preferenceRules), authController.updatePreferences);
router.patch("/password", protect, authLimiter, validate(changePasswordRules), authController.changePassword);
router.delete("/me", protect, authLimiter, validate(deleteMeRules), authController.deleteMe);

const forgotPasswordRules = [
  body("email")
    .exists({ values: "falsy" })
    .withMessage("email is required")
    .bail()
    .trim()
    .isEmail()
    .withMessage("email must be a valid address")
    .normalizeEmail(),
];

const resetPasswordRules = [
  body("token")
    .exists({ values: "falsy" })
    .withMessage("token is required")
    .bail()
    .isString()
    .withMessage("token must be text")
    .bail()
    .trim()
    .isLength({ min: 32, max: 128 })
    .withMessage("reset token is invalid"),
  body("password")
    .exists({ values: "falsy" })
    .withMessage("password is required")
    .bail()
    .isLength({ min: 8 })
    .withMessage("password must be at least 8 characters")
    .matches(/[A-Za-z]/)
    .withMessage("password must contain a letter")
    .matches(/[0-9]/)
    .withMessage("password must contain a number"),
];

router.post("/forgot-password", authLimiter, validate(forgotPasswordRules), authController.forgotPassword);
router.post("/reset-password", authLimiter, validate(resetPasswordRules), authController.resetPassword);

module.exports = router;
