const { expect } = require("chai");
const request = require("supertest");

const app = require("../src/app");

// Bootstrap smoke test. Phase 5 adds the real service/controller/repository tests.
describe("GET /api/health", () => {
  it("answers with a success envelope", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal({ success: true, message: "OK" });
  });
});
