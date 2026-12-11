// Operational error: something the caller did wrong, or a known failure the API
// can describe. Anything thrown without one of these is a 500 and a bug.
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = "Invalid request") {
    return new AppError(message, 400);
  }

  static unauthorized(message = "Not authenticated") {
    return new AppError(message, 401);
  }

  static forbidden(message = "Not allowed") {
    return new AppError(message, 403);
  }

  static notFound(message = "Not found") {
    return new AppError(message, 404);
  }

  static conflict(message = "Conflict") {
    return new AppError(message, 409);
  }
}

module.exports = AppError;
