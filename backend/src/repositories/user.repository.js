// SQL for the users table. Services never build queries; they call these.
const { User } = require("../models");

module.exports = {
  findByEmail(email) {
    return User.findOne({ where: { email } });
  },

  findById(id) {
    return User.findByPk(id);
  },

  create({ name, email, passwordHash }) {
    return User.create({ name, email, passwordHash });
  },

  updatePasswordHash(user, passwordHash) {
    return user.update({ passwordHash });
  },

  updateProfile(user, values) {
    return user.update(values);
  },

  updatePreferences(user, values) {
    return user.update(values);
  },

  destroy(user) {
    return user.destroy();
  },
};
