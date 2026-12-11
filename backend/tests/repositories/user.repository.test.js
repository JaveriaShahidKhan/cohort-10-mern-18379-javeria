const { expect } = require("chai");
const sinon = require("sinon");

const { User } = require("../../src/models");
const userRepository = require("../../src/repositories/user.repository");

describe("user.repository", () => {
  afterEach(() => sinon.restore());

  it("findByEmail queries by email", async () => {
    const findOne = sinon.stub(User, "findOne").resolves({ id: 1 });

    const user = await userRepository.findByEmail("ali@example.com");

    expect(user.id).to.equal(1);
    expect(findOne.firstCall.args[0]).to.deep.equal({ where: { email: "ali@example.com" } });
  });

  it("findById uses the primary key", async () => {
    const findByPk = sinon.stub(User, "findByPk").resolves({ id: 3 });

    await userRepository.findById(3);

    expect(findByPk.calledWith(3)).to.equal(true);
  });

  it("create passes name, email and hash", async () => {
    const create = sinon.stub(User, "create").resolves({ id: 4 });

    await userRepository.create({ name: "Ali", email: "ali@example.com", passwordHash: "hash" });

    expect(create.firstCall.args[0]).to.deep.equal({
      name: "Ali",
      email: "ali@example.com",
      passwordHash: "hash",
    });
  });
});
