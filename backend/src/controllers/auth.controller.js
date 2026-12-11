// Thin controllers: take the request, call the service, shape the response.
const logger = require("../config/logger");
const asyncHandler = require("../utils/asyncHandler");
const authService = require("../services/auth.service");

const signup = asyncHandler(async (req, res) => {
  const user = await authService.signup(req.body);

  logger.info({ userId: user.id }, "user signed up");
  res.status(201).json({ success: true, data: { user } });
});

const login = asyncHandler(async (req, res) => {
  try {
    const { user, token } = await authService.login(req.body);

    logger.info({ userId: user.id }, "login succeeded");
    return res.json({ success: true, data: { token, user } });
  } catch (error) {
    // Never log the password - only the email that was tried and why it failed.
    logger.warn({ email: req.body.email, reason: error.message }, "login failed");
    throw error;
  }
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);

  res.json({ success: true, data: { user } });
});

module.exports = { signup, login, me };
