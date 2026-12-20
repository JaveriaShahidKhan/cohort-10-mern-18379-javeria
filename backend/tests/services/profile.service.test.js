const { expect } = require("chai");
const sinon = require("sinon");
const bcrypt = require("bcrypt");
const authService = require("../../src/services/auth.service");
const noteService = require("../../src/services/note.service");
const userRepository = require("../../src/repositories/user.repository");
const noteRepository = require("../../src/repositories/note.repository");
const tagRepository = require("../../src/repositories/tag.repository");
const passwordResetTokenRepository = require("../../src/repositories/passwordResetToken.repository");

function userFixture(overrides = {}) {
  return {
    id: 7,
    name: "Old Name",
    email: "old@example.com",
    passwordHash: overrides.passwordHash || "$2b$04$invalid",
    aiSuggestionsEnabled: false,
    ...overrides,
  };
}

function withToJSON(obj) {
  return {
    ...obj,
    toJSON() {
      const values = { ...this };
      delete values.toJSON;
      delete values.passwordHash;
      return values;
    },
  };
}

describe("Profile account services", () => {
  afterEach(() => sinon.restore());

  it("updates name and normalized email and returns safe user data", async () => {
    const user = withToJSON(userFixture());
    sinon.stub(userRepository, "findById").resolves(user);
    sinon.stub(userRepository, "findByEmail").resolves(null);
    const updateStub = sinon.stub(userRepository, "updateProfile").callsFake(async (target, patch) => {
      Object.assign(target, patch);
      return target;
    });

    const result = await authService.updateProfile(7, {
      name: "  Javeria Khan  ",
      email: "  JAVERIA@Example.COM ",
    });

    expect(updateStub.calledOnce).to.equal(true);
    expect(updateStub.firstCall.args[1]).to.deep.equal({
      name: "Javeria Khan",
      email: "javeria@example.com",
    });
    expect(result.name).to.equal("Javeria Khan");
    expect(result.email).to.equal("javeria@example.com");
    expect(result.passwordHash).to.equal(undefined);
  });

  it("rejects an email already used by another account", async () => {
    sinon.stub(userRepository, "findById").resolves(withToJSON(userFixture()));
    sinon.stub(userRepository, "findByEmail").resolves({ id: 99 });
    let failure;
    try {
      await authService.updateProfile(7, { email: "taken@example.com" });
    } catch (error) {
      failure = error;
    }
    expect(failure).to.be.an("error");
    expect(failure.statusCode).to.equal(409);
  });

  it("requires the current password before changing it", async () => {
    const passwordHash = await bcrypt.hash("OldPass1", 4);
    sinon.stub(userRepository, "findById").resolves(userFixture({ passwordHash }));
    const updateStub = sinon.stub(userRepository, "updatePasswordHash").resolves();
    let failure;
    try {
      await authService.changePassword(7, { currentPassword: "WrongPass1", newPassword: "NewPass1" });
    } catch (error) {
      failure = error;
    }
    expect(failure).to.be.an("error");
    expect(failure.statusCode).to.equal(400);
    expect(updateStub.called).to.equal(false);
  });

  it("hashes the new password and invalidates reset links", async () => {
    const passwordHash = await bcrypt.hash("OldPass1", 4);
    const user = userFixture({ passwordHash });
    sinon.stub(userRepository, "findById").resolves(user);
    const updateStub = sinon.stub(userRepository, "updatePasswordHash").resolves();
    const resetStub = sinon.stub(passwordResetTokenRepository, "invalidateActiveForUser").resolves();

    const result = await authService.changePassword(7, {
      currentPassword: "OldPass1",
      newPassword: "NewPass2",
    });

    expect(result).to.deep.equal({ updated: true });
    expect(updateStub.calledOnce).to.equal(true);
    const savedHash = updateStub.firstCall.args[1];
    expect(savedHash).to.not.equal("NewPass2");
    expect(await bcrypt.compare("NewPass2", savedHash)).to.equal(true);
    expect(resetStub.calledOnceWith(7)).to.equal(true);
  });

  it("requires the password to delete an account", async () => {
    const passwordHash = await bcrypt.hash("OldPass1", 4);
    sinon.stub(userRepository, "findById").resolves(userFixture({ passwordHash }));
    const destroyStub = sinon.stub(userRepository, "destroy").resolves();
    let failure;
    try {
      await authService.deleteAccount(7, { password: "WrongPass1" });
    } catch (error) {
      failure = error;
    }
    expect(failure).to.be.an("error");
    expect(failure.statusCode).to.equal(400);
    expect(destroyStub.called).to.equal(false);
  });

  it("deletes the account when the password matches", async () => {
    const passwordHash = await bcrypt.hash("OldPass1", 4);
    const user = userFixture({ passwordHash });
    sinon.stub(userRepository, "findById").resolves(user);
    const destroyStub = sinon.stub(userRepository, "destroy").resolves();

    const result = await authService.deleteAccount(7, { password: "OldPass1" });

    expect(result).to.deep.equal({ deleted: true });
    expect(destroyStub.calledOnceWith(user)).to.equal(true);
  });

  it("persists aiSuggestionsEnabled as a boolean", async () => {
    const user = withToJSON(userFixture());
    sinon.stub(userRepository, "findById").resolves(user);
    const updateStub = sinon.stub(userRepository, "updatePreferences").callsFake(async (target, values) => {
      Object.assign(target, values);
      return target;
    });

    const result = await authService.updatePreferences(7, { aiSuggestionsEnabled: true });

    expect(updateStub.firstCall.args[1]).to.deep.equal({ aiSuggestionsEnabled: true });
    expect(result.aiSuggestionsEnabled).to.equal(true);
  });
});

describe("Note export and import services", () => {
  afterEach(() => sinon.restore());

  it("exports only the authenticated user's notes without ownership or secrets", async () => {
    sinon.stub(noteRepository, "findAllByUserForExport").resolves([
      {
        toJSON: () => ({
          id: 11,
          userId: 7,
          title: "Exported note",
          content: "<p>Hello</p>",
          category: "Work",
          pinned: true,
          archivedAt: null,
          trashedAt: null,
          createdAt: "2026-12-20T10:00:00.000Z",
          updatedAt: "2026-12-20T10:00:00.000Z",
          tags: [{ name: "project" }],
        }),
      },
    ]);

    const result = await noteService.exportNotes(7);

    expect(result.app).to.equal("Notemind");
    expect(result.noteCount).to.equal(1);
    expect(result.notes[0]).to.include({ title: "Exported note", category: "Work", pinned: true });
    expect(result.notes[0].tags).to.deep.equal(["project"]);
    expect(result.notes[0].userId).to.equal(undefined);
    expect(result.notes[0].id).to.equal(undefined);
  });

  it("validates the import payload shape and maximum count", async () => {
    let shapeFailure;
    try {
      await noteService.importNotes(7, { nope: [] });
    } catch (error) {
      shapeFailure = error;
    }
    expect(shapeFailure.statusCode).to.equal(400);

    let countFailure;
    try {
      await noteService.importNotes(7, {
        notes: Array.from({ length: 501 }, () => ({ title: "Too many" })),
      });
    } catch (error) {
      countFailure = error;
    }
    expect(countFailure.statusCode).to.equal(400);
  });

  it("imports valid notes for the current user and reports partial failures", async () => {
    const created = [];
    sinon.stub(noteRepository, "withTransaction").callsFake((handler) => handler({ id: "tx" }));
    sinon.stub(noteRepository, "create").callsFake(async (values) => {
      const note = { id: 100 + created.length, ...values };
      created.push(note);
      return note;
    });
    sinon.stub(tagRepository, "findByNormalizedName").resolves(null);
    const tagCreate = sinon.stub(tagRepository, "create").resolves({ id: 3, name: "ideas", normalizedName: "ideas" });
    const replaceTags = sinon.stub(noteRepository, "replaceTags").resolves();

    const result = await noteService.importNotes(7, {
      notes: [
        {
          title: "  Imported note  ",
          content: "<p onclick=\"alert(1)\">Safe</p><script>alert(1)</script>",
          category: "Work",
          pinned: true,
          tags: ["Ideas"],
          userId: 999,
        },
        { title: "" },
        { title: "Wrong category", category: "Nope" },
      ],
    });

    expect(result.importedCount).to.equal(1);
    expect(result.failedCount).to.equal(2);
    expect(result.totalCount).to.equal(3);
    expect(result.errors.map((item) => item.index)).to.deep.equal([1, 2]);
    expect(created).to.have.length(1);
    expect(created[0].userId).to.equal(7);
    expect(created[0].title).to.equal("Imported note");
    expect(created[0].content).to.not.include("<script");
    expect(created[0].content).to.not.include("onclick");
    expect(tagCreate.calledOnce).to.equal(true);
    expect(replaceTags.calledOnceWith(100, [3], { id: "tx" })).to.equal(true);
  });
});
