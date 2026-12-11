const { expect } = require("chai");
const jwt = require("jsonwebtoken");
const sinon = require("sinon");

const env = require("../../src/config/env");
const protect = require("../../src/middleware/auth.middleware");
const userRepository = require("../../src/repositories/user.repository");
const { createRequest, createResponse } = require("../helpers/mocks");

// asyncHandler-wrapped middleware: resolve with whatever next() receives.
function run(req) {
  return new Promise((resolve) => {
    protect(req, createResponse(), (error) => resolve(error));
  });
}

describe("auth.middleware (protect)", () => {
  afterEach(() => sinon.restore());

  it("rejects a request with no Authorization header", async () => {
    const error = await run(createRequest());

    expect(error.statusCode).to.equal(401);
    expect(error.message).to.equal("Authentication required");
  });

  it("rejects a header that is not a Bearer token", async () => {
    const error = await run(createRequest({ headers: { authorization: "Basic abc" } }));

    expect(error.statusCode).to.equal(401);
  });

  it("rejects an invalid token", async () => {
    const error = await run(createRequest({ headers: { authorization: "Bearer not-a-jwt" } }));

    expect(error.statusCode).to.equal(401);
    expect(error.message).to.equal("Invalid or expired token");
  });

  it("rejects an expired token", async () => {
    const expired = jwt.sign({ id: 1 }, env.jwt.secret, { expiresIn: -10 });

    const error = await run(createRequest({ headers: { authorization: `Bearer ${expired}` } }));

    expect(error.statusCode).to.equal(401);
  });

  it("rejects a valid token whose user no longer exists", async () => {
    const token = jwt.sign({ id: 42 }, env.jwt.secret);
    sinon.stub(userRepository, "findById").resolves(null);

    const error = await run(createRequest({ headers: { authorization: `Bearer ${token}` } }));

    expect(error.statusCode).to.equal(401);
  });

  it("attaches req.user and calls next() for a good token", async () => {
    const token = jwt.sign({ id: 7 }, env.jwt.secret);
    const user = { id: 7, email: "ali@example.com" };
    sinon.stub(userRepository, "findById").resolves(user);
    const req = createRequest({ headers: { authorization: `Bearer ${token}` } });

    const error = await run(req);

    expect(error).to.equal(undefined);
    expect(req.user).to.equal(user);
  });
});
