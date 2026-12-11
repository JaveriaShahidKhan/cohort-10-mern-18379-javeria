const { validationResult } = require("express-validator");
const AppError = require("../utils/AppError");

// Runs express-validator rule chains and turns the first failure into a 400 with
// a readable message, so every route reports validation the same way.
module.exports = function validate(rules) {
  return async function validateRequest(req, res, next) {
    await Promise.all(rules.map((rule) => rule.run(req)));

    const result = validationResult(req);
    if (result.isEmpty()) return next();

    return next(AppError.badRequest(result.array({ onlyFirstError: true })[0].msg));
  };
};
