const { expect } = require("chai");
const sinon = require("sinon");

const authController = require("../../src/controllers/auth.controller");
const authService = require("../../src/services/auth.service");
const logger = require("../../src/config/logger");
const { createRequest, createResponse } = require("../helpers/mocks");

// Runs an asyncHandler-wrapped controller and resolves with what next() got.
// Resolves with what next() got, or undefined once the handler wrote a response.
function run(handler, req, res) {
  return new Promise((resolve) => {
    res.done = () => resolve(undefined);
    handler(req, res, (error) => resolve(error));
  });
}

describe("auth.controller", () => {
  afterEach(() => sinon.restore());

  it("signup answers 201 with the created user", async () => {
    const user = { id: 1, name: "Ali", email: "ali@example.com" };
    const signup = sinon.stub(authService, "signup").resolves(user);
    const res = createResponse();

    const error = await run(authController.signup, createRequest({ body: { name: "Ali" } }), res);

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(201);
    expect(res.body).to.deep.equal({ success: true, data: { user } });
    expect(signup.calledWith({ name: "Ali" })).to.equal(true);
  });

  it("signup forwards a service error to next", async () => {
    const failure = new Error("duplicate");
    sinon.stub(authService, "signup").rejects(failure);
    const res = createResponse();

    const error = await run(authController.signup, createRequest({ body: {} }), res);

    expect(error).to.equal(failure);
    expect(res.finished).to.equal(false);
  });

  it("login answers 200 with token and user", async () => {
    sinon.stub(authService, "login").resolves({ user: { id: 1 }, token: "jwt" });
    const res = createResponse();

    const error = await run(authController.login, createRequest({ body: { email: "a@b.co", password: "x" } }), res);

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({ success: true, data: { token: "jwt", user: { id: 1 } } });
  });

  it("login logs the failure without the password and re-throws", async () => {
    const failure = Object.assign(new Error("Invalid email or password"), { statusCode: 401 });
    sinon.stub(authService, "login").rejects(failure);
    const warn = sinon.stub(logger, "warn");
    const res = createResponse();

    const error = await run(
      authController.login,
      createRequest({ body: { email: "ali@example.com", password: "secret-pw" } }),
      res,
    );

    expect(error).to.equal(failure);
    expect(warn.calledOnce).to.equal(true);
    expect(JSON.stringify(warn.firstCall.args)).to.not.contain("secret-pw");
    expect(warn.firstCall.args[0].email).to.equal("ali@example.com");
  });

  it("me answers 200 with the current user", async () => {
    sinon.stub(authService, "getCurrentUser").resolves({ id: 3, email: "a@b.co" });
    const res = createResponse();

    await run(authController.me, createRequest({ user: { id: 3 } }), res);

    expect(res.statusCode).to.equal(200);
    expect(res.body.data.user.id).to.equal(3);
  });
});
