const { expect } = require("chai");
const AppError = require("../../src/utils/AppError");

describe("AppError", () => {
  it("defaults to 500 and marks itself operational", () => {
    const error = new AppError("boom");

    expect(error.message).to.equal("boom");
    expect(error.statusCode).to.equal(500);
    expect(error.isOperational).to.equal(true);
    expect(error).to.be.instanceOf(Error);
  });

  it("keeps the status code it is given", () => {
    expect(new AppError("nope", 418).statusCode).to.equal(418);
  });

  it("exposes the helpers used by the services", () => {
    expect(AppError.badRequest().statusCode).to.equal(400);
    expect(AppError.unauthorized().statusCode).to.equal(401);
    expect(AppError.forbidden().statusCode).to.equal(403);
    expect(AppError.notFound().statusCode).to.equal(404);
    expect(AppError.conflict().statusCode).to.equal(409);
  });
});
