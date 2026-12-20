// Signup and login rules. No Express objects in here: this is where the password
// is hashed, the token is signed and the "same message for both failures" rule
// lives, so a controller stays three lines long.
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const logger = require("../config/logger");
const AppError = require("../utils/AppError");
const userRepository = require("../repositories/user.repository");
const passwordResetTokenRepository = require("../repositories/passwordResetToken.repository");
const mailService = require("./mail.service");

const INVALID_CREDENTIALS = "Invalid email or password";
const INVALID_RESET_TOKEN = "Invalid or expired reset token";

function signToken(user) {
  return jwt.sign({ id: user.id }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
}

async function signup({ name, email, password }) {
  const existing = await userRepository.findByEmail(email);
  if (existing) throw AppError.conflict("That email is already registered");

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
  const user = await userRepository.create({ name, email, passwordHash });

  return user.toJSON();
}

async function login({ email, password }) {
  const user = await userRepository.findByEmail(email);

  // Same message whether the email is unknown or the password is wrong, so the
  // response cannot be used to enumerate accounts.
  if (!user) throw AppError.unauthorized(INVALID_CREDENTIALS);

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) throw AppError.unauthorized(INVALID_CREDENTIALS);

  return { user: user.toJSON(), token: signToken(user) };
}

async function getCurrentUser(userId) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("This account no longer exists");
  return user.toJSON();
}

// Update the safe profile fields only. Email is normalised here as well as by
// the route validator so direct service callers cannot bypass uniqueness.
async function updateProfile(userId, { name, email } = {}) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("This account no longer exists");

  const patch = {};

  if (name !== undefined) {
    if (typeof name !== "string") throw AppError.badRequest("name must be text");
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      throw AppError.badRequest("name must be 2 to 100 characters");
    }
    patch.name = trimmed;
  }

  if (email !== undefined) {
    if (typeof email !== "string") throw AppError.badRequest("email must be text");
    const normalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 150) {
      throw AppError.badRequest("email must be a valid address");
    }
    const existing = await userRepository.findByEmail(normalized);
    if (existing && Number(existing.id) !== Number(user.id)) {
      throw AppError.conflict("That email is already registered");
    }
    patch.email = normalized;
  }

  if (Object.keys(patch).length === 0) {
    throw AppError.badRequest("provide at least one of: name, email");
  }

  const updated = (await userRepository.updateProfile(user, patch)) || user;
  return updated.toJSON();
}

async function changePassword(userId, { currentPassword, newPassword } = {}) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("This account no longer exists");

  if (typeof currentPassword !== "string" || !currentPassword) {
    throw AppError.badRequest("currentPassword is required");
  }
  if (typeof newPassword !== "string" || newPassword.length < 8) {
    throw AppError.badRequest("newPassword must be at least 8 characters");
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) throw AppError.badRequest("Current password is incorrect");

  const passwordHash = await bcrypt.hash(newPassword, env.bcryptSaltRounds);
  await userRepository.updatePasswordHash(user, passwordHash);
  // A password change invalidates any outstanding reset links.
  await passwordResetTokenRepository.invalidateActiveForUser(user.id);
  return { updated: true };
}

// Account deletion relies on the ON DELETE CASCADE foreign keys (notes, tags,
// note_tags, favorites, recent_notes, password_reset_tokens). The user row is
// removed last; because protect() loads the user on every request, the deleted
// account's existing JWTs immediately fail with 401.
async function deleteAccount(userId, { password } = {}) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("This account no longer exists");

  if (typeof password !== "string" || !password) {
    throw AppError.badRequest("password is required");
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw AppError.badRequest("Password is incorrect");

  await userRepository.destroy(user);
  return { deleted: true };
}

async function updatePreferences(userId, { aiSuggestionsEnabled } = {}) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("This account no longer exists");

  if (typeof aiSuggestionsEnabled !== "boolean") {
    throw AppError.badRequest("aiSuggestionsEnabled must be true or false");
  }

  const updated = (await userRepository.updatePreferences(user, { aiSuggestionsEnabled })) || user;
  return updated.toJSON();
}

function hashResetToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function buildResetUrl(token) {
  const base = env.clientUrl.replace(/\/+$/, "");
  return `${base}/reset-password?token=${token}`;
}

// Always resolves the same way for a known and an unknown address: the caller
// must not be able to tell whether an account exists. A mail failure is logged
// and swallowed for the same reason.
async function requestPasswordReset({ email }) {
  const user = await userRepository.findByEmail(email);
  if (!user) return { requested: true };

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + env.resetTokenTtlMinutes * 60 * 1000);

  // Only the newest link may work.
  await passwordResetTokenRepository.invalidateActiveForUser(user.id);
  await passwordResetTokenRepository.create({
    userId: user.id,
    tokenHash: hashResetToken(token),
    expiresAt,
  });

  try {
    await mailService.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl: buildResetUrl(token),
      expiresInMinutes: env.resetTokenTtlMinutes,
    });
  } catch (error) {
    logger.error({ err: error }, "password reset email delivery failed");
  }

  return { requested: true };
}

async function resetPassword({ token, password }) {
  const record = await passwordResetTokenRepository.findByTokenHash(hashResetToken(token));
  const now = new Date();

  if (!record || record.consumedAt || record.expiresAt <= now) {
    throw AppError.badRequest(INVALID_RESET_TOKEN);
  }

  const user = await userRepository.findById(record.userId);
  if (!user) throw AppError.badRequest(INVALID_RESET_TOKEN);

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
  await userRepository.updatePasswordHash(user, passwordHash);
  await passwordResetTokenRepository.consume(record);
  await passwordResetTokenRepository.invalidateActiveForUser(user.id);

  return user.toJSON();
}

module.exports = {
  signup,
  login,
  getCurrentUser,
  updateProfile,
  changePassword,
  deleteAccount,
  updatePreferences,
  requestPasswordReset,
  resetPassword,
  hashResetToken,
};
