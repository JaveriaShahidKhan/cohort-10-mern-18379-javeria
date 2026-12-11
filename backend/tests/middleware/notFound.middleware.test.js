const { expect } = require("chai");

const notFound = require("../../src/middleware/notFound.middleware");
const { createRequest } = require("../helpers/mocks");

describe("notFound.middleware", () => {
  it("passes a 404 AppError describing the route", () => {
    const req = createRequest();
    req.method = "GET";
    req.originalUrl = "/api/does-not-exist";

    let captured;
    notFound(req, {}, (error) => {
      captured = error;
    });

    expect(captured.statusCode).to.equal(404);
    expect(captured.message).to.equal("Route not found: GET /api/does-not-exist");
  });
});
