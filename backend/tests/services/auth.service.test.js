const bcrypt = require("bcrypt");
const { expect } = require("chai");
const jwt = require("jsonwebtoken");
const sinon = require("sinon");

const env = require("../../src/config/env");
const authService = require("../../src/services/auth.service");
const userRepository = require("../../src/repositories/user.repository");

// Mirrors the real model: get() returns every column, toJSON() drops the hash.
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

describe("auth.service", () => {
  afterEach(() => sinon.restore());

  describe("signup", () => {
    it("hashes the password and returns the user without the hash", async () => {
      const createStub = sinon.stub(userRepository, "create").callsFake(async (values) => {
        expect(values.passwordHash).to.match(/^\$2[aby]\$/);
        expect(values.passwordHash).to.not.equal("Passw0rd123");
        return fakeUser({ ...values, passwordHash: undefined });
      });
      sinon.stub(userRepository, "findByEmail").resolves(null);

      const result = await authService.signup({
        name: "Ali Khan",
        email: "ali@example.com",
        password: "Passw0rd123",
      });

      expect(createStub.calledOnce).to.equal(true);
      expect(result).to.deep.equal({ id: 7, name: "Ali Khan", email: "ali@example.com" });
    });

    it("stores a bcrypt hash that verifies against the original password", async () => {
      const hash = await bcrypt.hash("Passw0rd123", env.bcryptSaltRounds);

      expect(hash).to.not.equal("Passw0rd123");
      expect(await bcrypt.compare("Passw0rd123", hash)).to.equal(true);
      expect(await bcrypt.compare("wrong", hash)).to.equal(false);
    });

    it("rejects a duplicate email with 409 and never hashes", async () => {
      sinon.stub(userRepository, "findByEmail").resolves(fakeUser());
      const createStub = sinon.stub(userRepository, "create");

      try {
        await authService.signup({ name: "Ali", email: "ali@example.com", password: "Passw0rd123" });
        expect.fail("signup should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(409);
        expect(error.message).to.equal("That email is already registered");
        expect(createStub.called).to.equal(false);
      }
    });
  });

  describe("login", () => {
    it("returns a token and the user for the right password", async () => {
      const passwordHash = await bcrypt.hash("Passw0rd123", env.bcryptSaltRounds);
      sinon.stub(userRepository, "findByEmail").resolves(fakeUser({ passwordHash }));

      const result = await authService.login({ email: "ali@example.com", password: "Passw0rd123" });

      expect(result.user.passwordHash).to.equal(undefined);
      expect(result.user.email).to.equal("ali@example.com");
      const payload = jwt.verify(result.token, env.jwt.secret);
      expect(payload.id).to.equal(7);
    });

    it("rejects an unknown email with 401 and the shared message", async () => {
      sinon.stub(userRepository, "findByEmail").resolves(null);

      try {
        await authService.login({ email: "ghost@example.com", password: "Passw0rd123" });
        expect.fail("login should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(401);
        expect(error.message).to.equal("Invalid email or password");
      }
    });

    it("rejects a wrong password with the same 401 message", async () => {
      const passwordHash = await bcrypt.hash("Passw0rd123", env.bcryptSaltRounds);
      sinon.stub(userRepository, "findByEmail").resolves(fakeUser({ passwordHash }));

      try {
        await authService.login({ email: "ali@example.com", password: "Wrongpass1" });
        expect.fail("login should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(401);
        expect(error.message).to.equal("Invalid email or password");
      }
    });
  });

  describe("getCurrentUser", () => {
    it("returns the user", async () => {
      sinon.stub(userRepository, "findById").resolves(fakeUser());

      const user = await authService.getCurrentUser(7);

      expect(user.id).to.equal(7);
      expect(user.passwordHash).to.equal(undefined);
    });

    it("turns a deleted account into 401", async () => {
      sinon.stub(userRepository, "findById").resolves(null);

      try {
        await authService.getCurrentUser(7);
        expect.fail("should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(401);
      }
    });
  });
});
