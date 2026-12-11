const { expect } = require("chai");
const sinon = require("sinon");
const { UniqueConstraintError, ValidationError } = require("sequelize");

const env = require("../../src/config/env");
const errorHandler = require("../../src/middleware/error.middleware");
const AppError = require("../../src/utils/AppError");
const { createRequest, createResponse } = require("../helpers/mocks");

function handle(error) {
  const res = createResponse();
  errorHandler(error, createRequest(), res, () => {});
  return res;
}

describe("error.middleware", () => {
  afterEach(() => sinon.restore());

  it("uses the AppError status and message", () => {
    const res = handle(AppError.badRequest("name is required"));

    expect(res.statusCode).to.equal(400);
    expect(res.body).to.deep.equal({ success: false, message: "name is required" });
  });

  it("maps an unknown error to 500 without leaking the message", () => {
    const res = handle(new Error("database exploded"));

    expect(res.statusCode).to.equal(500);
    expect(res.body.message).to.equal("Something went wrong");
  });

  it("maps a unique constraint to 409", () => {
    const error = new UniqueConstraintError({
      errors: [{ path: "email", message: "email must be unique" }],
    });

    const res = handle(error);

    expect(res.statusCode).to.equal(409);
    expect(res.body.message).to.equal("That email is already registered");
  });

  it("maps a validation error to 400 with its messages", () => {
    const error = new ValidationError("validation failed", [
      { message: "title must be 1 to 200 characters" },
    ]);

    const res = handle(error);

    expect(res.statusCode).to.equal(400);
    expect(res.body.message).to.equal("title must be 1 to 200 characters");
  });

  it("maps a JWT error to 401", () => {
    const error = Object.assign(new Error("jwt malformed"), { name: "JsonWebTokenError" });

    const res = handle(error);

    expect(res.statusCode).to.equal(401);
    expect(res.body.message).to.equal("Invalid or expired token");
  });

  it("maps a body-parser syntax error to 400", () => {
    const error = Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed" });

    const res = handle(error);

    expect(res.statusCode).to.equal(400);
    expect(res.body.message).to.equal("Request body is not valid JSON");
  });

  it("hides a 500 message in production but keeps it elsewhere", () => {
    const production = sinon.stub(env, "isProduction").value(true);
    const res = handle(new AppError("internal detail", 500));
    expect(res.statusCode).to.equal(500);
    expect(res.body.message).to.equal("Something went wrong");

    production.restore();
    const dev = handle(new AppError("internal detail", 500));
    expect(dev.body.message).to.equal("internal detail");
  });

  it("does nothing when the response already started", () => {
    const res = createResponse();
    res.headersSent = true;

    errorHandler(new Error("late"), createRequest(), res, () => {});

    expect(res.finished).to.equal(false);
    expect(res.statusCode).to.equal(200);
  });
});
