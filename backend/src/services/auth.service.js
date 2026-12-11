// Signup and login rules. No Express objects in here: this is where the password
// is hashed, the token is signed and the "same message for both failures" rule
// lives, so a controller stays three lines long.
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const userRepository = require("../repositories/user.repository");

const INVALID_CREDENTIALS = "Invalid email or password";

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

module.exports = { signup, login, getCurrentUser };
