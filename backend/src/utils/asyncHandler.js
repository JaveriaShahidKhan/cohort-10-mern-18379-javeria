// Wraps an async handler so a rejected promise reaches Express's error chain
// instead of hanging the request.
module.exports = function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};
