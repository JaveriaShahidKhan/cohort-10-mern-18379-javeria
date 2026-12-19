const { expect } = require("chai");
const sinon = require("sinon");

const { PasswordResetToken } = require("../../src/models");
const passwordResetTokenRepository = require("../../src/repositories/passwordResetToken.repository");

describe("passwordResetToken.repository", () => {
  afterEach(() => sinon.restore());

  it("create stores userId, hash and expiry", async () => {
    const create = sinon.stub(PasswordResetToken, "create").resolves({ id: 1 });
    const expiresAt = new Date(Date.now() + 60000);

    await passwordResetTokenRepository.create({ userId: 7, tokenHash: "hash", expiresAt });

    expect(create.firstCall.args[0]).to.deep.equal({ userId: 7, tokenHash: "hash", expiresAt });
  });

  it("findByTokenHash looks up the hash", async () => {
    const findOne = sinon.stub(PasswordResetToken, "findOne").resolves({ id: 1 });

    const found = await passwordResetTokenRepository.findByTokenHash("hash");

    expect(found.id).to.equal(1);
    expect(findOne.firstCall.args[0]).to.deep.equal({ where: { tokenHash: "hash" } });
  });

  it("consume stamps consumedAt on the instance", async () => {
    const update = sinon.stub().resolves({});
    const token = { update };

    await passwordResetTokenRepository.consume(token);

    expect(update.calledOnce).to.equal(true);
    expect(update.firstCall.args[0].consumedAt).to.be.instanceOf(Date);
  });

  it("invalidateActiveForUser only touches unused rows of that user", async () => {
    const update = sinon.stub(PasswordResetToken, "update").resolves([2]);

    await passwordResetTokenRepository.invalidateActiveForUser(7);

    const [values, options] = update.firstCall.args;
    expect(values.consumedAt).to.be.instanceOf(Date);
    expect(options).to.deep.equal({ where: { userId: 7, consumedAt: null } });
  });
});
