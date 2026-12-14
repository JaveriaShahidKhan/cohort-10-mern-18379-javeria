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

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset({ email: req.body.email });

  logger.info("password reset requested");
  // Same answer whether or not the address has an account.
  res.json({
    success: true,
    message: "If an account exists for that email, a reset link is on its way.",
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const user = await authService.resetPassword({ token: req.body.token, password: req.body.password });

  logger.info({ userId: user.id }, "password reset completed");
  res.json({ success: true, message: "Your password has been updated. You can sign in now." });
});

module.exports = { signup, login, me, forgotPassword, resetPassword };
