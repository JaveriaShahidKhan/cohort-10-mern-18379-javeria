const bcrypt = require("bcrypt");
const { expect } = require("chai");
const sinon = require("sinon");

const env = require("../../src/config/env");
const authService = require("../../src/services/auth.service");
const userRepository = require("../../src/repositories/user.repository");
const passwordResetTokenRepository = require("../../src/repositories/passwordResetToken.repository");
const mailService = require("../../src/services/mail.service");

function fakeUser(overrides = {}) {
  const user = {
    id: 7,
    name: "Ali Khan",
    email: "ali@example.com",
    passwordHash: "stored-hash",
    ...overrides,
  };

  return {
    ...user,
    get: () => ({ ...user }),
    toJSON: () => {
      const values = { ...user };
      delete values.passwordHash;
      return values;
    },
  };
}

describe("auth.service password reset", () => {
  afterEach(() => sinon.restore());

  describe("requestPasswordReset", () => {
    it("does nothing for an unknown email but still resolves", async () => {
      sinon.stub(userRepository, "findByEmail").resolves(null);
      const createToken = sinon.stub(passwordResetTokenRepository, "create");
      const sendMail = sinon.stub(mailService, "sendPasswordResetEmail");

      const result = await authService.requestPasswordReset({ email: "ghost@example.com" });

      expect(result).to.deep.equal({ requested: true });
      expect(createToken.called).to.equal(false);
      expect(sendMail.called).to.equal(false);
    });

    it("stores only the hash of the token and emails the raw link", async () => {
      sinon.stub(userRepository, "findByEmail").resolves(fakeUser());
      const invalidate = sinon.stub(passwordResetTokenRepository, "invalidateActiveForUser").resolves();
      const createToken = sinon.stub(passwordResetTokenRepository, "create").resolves();
      const sendMail = sinon.stub(mailService, "sendPasswordResetEmail").resolves();

      await authService.requestPasswordReset({ email: "ali@example.com" });

      expect(invalidate.calledWith(7)).to.equal(true);
      expect(createToken.calledOnce).to.equal(true);

      const saved = createToken.firstCall.args[0];
      expect(saved.userId).to.equal(7);
      expect(saved.tokenHash).to.match(/^[a-f0-9]{64}$/);

      const mail = sendMail.firstCall.args[0];
      const tokenInLink = new URL(mail.resetUrl).searchParams.get("token");
      expect(mail.to).to.equal("ali@example.com");
      expect(tokenInLink).to.match(/^[a-f0-9]{64}$/);
      // The database never sees the token that was emailed.
      expect(saved.tokenHash).to.not.equal(tokenInLink);
      expect(saved.tokenHash).to.equal(authService.hashResetToken(tokenInLink));
      expect(saved.expiresAt.getTime()).to.be.greaterThan(Date.now());
      expect(mail.resetUrl.startsWith(`${env.clientUrl}/reset-password?token=`)).to.equal(true);
    });

    it("swallows a mail failure so the response does not reveal accounts", async () => {
      sinon.stub(userRepository, "findByEmail").resolves(fakeUser());
      sinon.stub(passwordResetTokenRepository, "invalidateActiveForUser").resolves();
      sinon.stub(passwordResetTokenRepository, "create").resolves();
      sinon.stub(mailService, "sendPasswordResetEmail").rejects(new Error("smtp down"));

      const result = await authService.requestPasswordReset({ email: "ali@example.com" });

      expect(result).to.deep.equal({ requested: true });
    });
  });

  describe("resetPassword", () => {
    it("hashes the new password, consumes the token and clears the others", async () => {
      const user = fakeUser();
      const record = { id: 1, userId: 7, consumedAt: null, expiresAt: new Date(Date.now() + 60000), update: sinon.stub() };
      sinon.stub(passwordResetTokenRepository, "findByTokenHash").resolves(record);
      sinon.stub(userRepository, "findById").resolves(user);
      const updateHash = sinon.stub(userRepository, "updatePasswordHash").resolves(user);
      const consume = sinon.stub(passwordResetTokenRepository, "consume").resolves(record);
      const invalidate = sinon.stub(passwordResetTokenRepository, "invalidateActiveForUser").resolves();

      const result = await authService.resetPassword({ token: "a".repeat(64), password: "NewPassw0rd" });

      expect(updateHash.calledOnce).to.equal(true);
      const [, hash] = updateHash.firstCall.args;
      expect(hash).to.match(/^\$2[aby]\$/);
      expect(await bcrypt.compare("NewPassw0rd", hash)).to.equal(true);
      expect(await bcrypt.compare("Passw0rd123", hash)).to.equal(false);
      expect(consume.calledWith(record)).to.equal(true);
      expect(invalidate.calledWith(7)).to.equal(true);
      expect(result).to.deep.equal({ id: 7, name: "Ali Khan", email: "ali@example.com" });
    });

    it("rejects an unknown token with 400", async () => {
      sinon.stub(passwordResetTokenRepository, "findByTokenHash").resolves(null);

      try {
        await authService.resetPassword({ token: "b".repeat(64), password: "NewPassw0rd" });
        expect.fail("resetPassword should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(400);
        expect(error.message).to.equal("Invalid or expired reset token");
      }
    });

    it("rejects an expired token with 400", async () => {
      sinon.stub(passwordResetTokenRepository, "findByTokenHash").resolves({
        id: 2,
        userId: 7,
        consumedAt: null,
        expiresAt: new Date(Date.now() - 1000),
      });

      try {
        await authService.resetPassword({ token: "c".repeat(64), password: "NewPassw0rd" });
        expect.fail("resetPassword should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(400);
      }
    });

    it("rejects an already used token with 400", async () => {
      sinon.stub(passwordResetTokenRepository, "findByTokenHash").resolves({
        id: 3,
        userId: 7,
        consumedAt: new Date(),
        expiresAt: new Date(Date.now() + 60000),
      });

      try {
        await authService.resetPassword({ token: "d".repeat(64), password: "NewPassw0rd" });
        expect.fail("resetPassword should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(400);
      }
    });
  });
});
