const jwt = require("jsonwebtoken");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const userRepository = require("../repositories/user.repository");

// Requires "Authorization: Bearer <token>", verifies it and attaches the user to
// req.user. Any missing, invalid or expired token is a 401 with one message.
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw AppError.unauthorized("Authentication required");
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwt.secret);
  } catch {
    throw AppError.unauthorized("Invalid or expired token");
  }

  const user = await userRepository.findById(payload.id);
  if (!user) throw AppError.unauthorized("Invalid or expired token");

  req.user = user;
  return next();
});

module.exports = protect;
