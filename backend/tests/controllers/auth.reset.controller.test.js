const { expect } = require("chai");
const sinon = require("sinon");

const authController = require("../../src/controllers/auth.controller");
const authService = require("../../src/services/auth.service");
const { createRequest, createResponse } = require("../helpers/mocks");

function run(handler, req, res) {
  return new Promise((resolve) => {
    res.done = () => resolve(undefined);
    handler(req, res, (error) => resolve(error));
  });
}

describe("auth.controller password reset", () => {
  afterEach(() => sinon.restore());

  it("forgotPassword answers 200 with the neutral message", async () => {
    const requestReset = sinon.stub(authService, "requestPasswordReset").resolves({ requested: true });
    const res = createResponse();

    const error = await run(
      authController.forgotPassword,
      createRequest({ body: { email: "ali@example.com" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body.success).to.equal(true);
    expect(res.body.message).to.contain("If an account exists");
    expect(requestReset.calledWith({ email: "ali@example.com" })).to.equal(true);
  });

  it("forgotPassword passes the same message for an unknown email", async () => {
    sinon.stub(authService, "requestPasswordReset").resolves({ requested: true });
    const res = createResponse();

    await run(authController.forgotPassword, createRequest({ body: { email: "ghost@example.com" } }), res);

    expect(res.body.message).to.equal(
      "If an account exists for that email, a reset link is on its way.",
    );
  });

  it("resetPassword answers 200 on success", async () => {
    const reset = sinon.stub(authService, "resetPassword").resolves({ id: 7 });
    const res = createResponse();

    const error = await run(
      authController.resetPassword,
      createRequest({ body: { token: "a".repeat(64), password: "NewPassw0rd" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body.message).to.contain("password has been updated");
    expect(reset.calledWith({ token: "a".repeat(64), password: "NewPassw0rd" })).to.equal(true);
  });

  it("resetPassword forwards a bad-token error to next", async () => {
    const failure = Object.assign(new Error("Invalid or expired reset token"), { statusCode: 400 });
    sinon.stub(authService, "resetPassword").rejects(failure);
    const res = createResponse();

    const error = await run(
      authController.resetPassword,
      createRequest({ body: { token: "b".repeat(64), password: "NewPassw0rd" } }),
      res,
    );

    expect(error).to.equal(failure);
    expect(res.finished).to.equal(false);
  });
});
