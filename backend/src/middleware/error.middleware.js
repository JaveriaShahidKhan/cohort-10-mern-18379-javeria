const { UniqueConstraintError, ValidationError } = require("sequelize");
const env = require("../config/env");
const logger = require("../config/logger");
const AppError = require("../utils/AppError");

const JWT_ERRORS = ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"];

// Maps a thrown error to { statusCode, message }. Stack traces are never part of
// the response: they are logged, and in production a 500 gets a generic message.
function toHttpError(error) {
  if (error instanceof AppError) {
    return { statusCode: error.statusCode, message: error.message };
  }

  if (error instanceof UniqueConstraintError) {
    const field = error.errors?.[0]?.path;
    return {
      statusCode: 409,
      message: field === "email" ? "That email is already registered" : "Duplicate value",
    };
  }

  if (error instanceof ValidationError) {
    return { statusCode: 400, message: error.errors.map((item) => item.message).join("; ") };
  }

  if (JWT_ERRORS.includes(error.name)) {
    return { statusCode: 401, message: "Invalid or expired token" };
  }

  if (error.type === "entity.parse.failed") {
    return { statusCode: 400, message: "Request body is not valid JSON" };
  }

  if (error.type === "entity.too.large" || error.status === 413) {
    return { statusCode: 413, message: "Request body is too large (maximum 2 MB)" };
  }

  return { statusCode: 500, message: "Something went wrong" };
}

module.exports = function errorHandler(error, req, res, _next) {
  if (res.headersSent) return;

  const { statusCode, message } = toHttpError(error);
  const requestLogger = req.log ?? logger;

  if (statusCode >= 500) {
    requestLogger.error({ err: error, stack: error.stack }, "request failed");
  } else {
    requestLogger.warn({ err: error }, "request rejected");
  }

  const body = {
    success: false,
    message: statusCode === 500 && env.isProduction ? "Something went wrong" : message,
  };

  res.status(statusCode).json(body);
};
