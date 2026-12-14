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
  requestPasswordReset,
  resetPassword,
  hashResetToken,
};
