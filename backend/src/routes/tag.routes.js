const router = require("express").Router();
const { body, param, query } = require("express-validator");
const validate = require("../middleware/validate.middleware");
const protect = require("../middleware/auth.middleware");
const tagController = require("../controllers/tag.controller");

router.use(protect);

const idRule = [param("id").isInt({ min: 1 }).withMessage("id must be a positive integer")];

const nameRules = [
  body("name")
    .exists({ values: "null" })
    .withMessage("name is required")
    .bail()
    .isString()
    .withMessage("name must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 40 })
    .withMessage("name must be 1 to 40 characters"),
];

const searchRules = [
  query("search").optional().isString().withMessage("search must be text").trim().isLength({ max: 40 }),
];

router.get("/", validate(searchRules), tagController.list);
router.post("/", validate(nameRules), tagController.create);
router.patch("/:id", validate([...idRule, ...nameRules]), tagController.rename);
router.delete("/:id", validate(idRule), tagController.remove);

module.exports = router;
