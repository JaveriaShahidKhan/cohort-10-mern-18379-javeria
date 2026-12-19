// SQL for password_reset_tokens. The service hashes the token before it gets
// here, so this table never sees the value that was emailed.
const { PasswordResetToken } = require("../models");

module.exports = {
  create({ userId, tokenHash, expiresAt }) {
    return PasswordResetToken.create({ userId, tokenHash, expiresAt });
  },

  findByTokenHash(tokenHash) {
    return PasswordResetToken.findOne({ where: { tokenHash } });
  },

  consume(token) {
    return token.update({ consumedAt: new Date() });
  },

  // Marks every unused token for the user as used so only the newest link works.
  invalidateActiveForUser(userId) {
    return PasswordResetToken.update(
      { consumedAt: new Date() },
      { where: { userId, consumedAt: null } },
    );
  },
};
