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

const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.id, {
    name: req.body.name,
    email: req.body.email,
  });

  logger.info({ userId: user.id }, "profile updated");
  res.json({ success: true, data: { user } });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const user = await authService.updatePreferences(req.user.id, {
    aiSuggestionsEnabled: req.body.aiSuggestionsEnabled,
  });

  logger.info({ userId: user.id, aiSuggestionsEnabled: user.aiSuggestionsEnabled }, "preferences updated");
  res.json({ success: true, data: { user } });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, {
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  });

  logger.info({ userId: req.user.id }, "password changed");
  res.json({ success: true, message: "Your password has been updated." });
});

const deleteMe = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  await authService.deleteAccount(userId, { password: req.body.password });

  logger.info({ userId }, "account deleted");
  res.json({ success: true, message: "Your account has been deleted." });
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

module.exports = { signup, login, me, updateMe, updatePreferences, changePassword, deleteMe, forgotPassword, resetPassword };
