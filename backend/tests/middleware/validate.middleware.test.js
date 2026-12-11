const express = require("express");
const { expect } = require("chai");
const { body } = require("express-validator");
const request = require("supertest");

const validate = require("../../src/middleware/validate.middleware");
const errorHandler = require("../../src/middleware/error.middleware");
const asyncHandler = require("../../src/utils/asyncHandler");

// A miniature app: the middleware under test, a handler, the real error handler.
const app = express();
app.use(express.json());
app.post(
  "/thing",
  validate([
    body("name")
      .exists({ values: "falsy" })
      .withMessage("name is required")
      .bail()
      .trim()
      .isLength({ min: 2, max: 5 })
      .withMessage("name must be 2 to 5 characters"),
  ]),
  (req, res) => res.json({ success: true, name: req.body.name }),
);
app.get(
  "/boom",
  asyncHandler(async () => {
    throw new Error("handler exploded");
  }),
);
app.use(errorHandler);

describe("validate.middleware", () => {
  it("lets a valid payload through, trimmed", async () => {
    const response = await request(app).post("/thing").send({ name: "  Ali  " });

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal({ success: true, name: "Ali" });
  });

  it("answers 400 with the first readable message", async () => {
    const response = await request(app).post("/thing").send({ name: "X" });

    expect(response.status).to.equal(400);
    expect(response.body).to.deep.equal({ success: false, message: "name must be 2 to 5 characters" });
  });

  it("answers 400 when a required field is missing", async () => {
    const response = await request(app).post("/thing").send({});

    expect(response.status).to.equal(400);
    expect(response.body.message).to.equal("name is required");
  });
});

describe("asyncHandler", () => {
  it("sends a thrown async error to the error handler", async () => {
    const response = await request(app).get("/boom");

    expect(response.status).to.equal(500);
    expect(response.body).to.deep.equal({ success: false, message: "Something went wrong" });
  });
});
