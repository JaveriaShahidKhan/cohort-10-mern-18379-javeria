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

module.exports = router;
