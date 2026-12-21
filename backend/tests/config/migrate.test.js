const { expect } = require("chai");
const sinon = require("sinon");

const {
  applyMigrations,
  loadMigrations,
  splitSqlStatements,
} = require("../../src/config/migrate");

describe("database migrations", () => {
  afterEach(() => sinon.restore());

  it("splits SQL statements and ignores comment lines", () => {
    const statements = splitSqlStatements(`
      -- create first table
      CREATE TABLE one (id INT);
      -- create second table
      CREATE TABLE two (id INT);
    `);

    expect(statements).to.deep.equal([
      "CREATE TABLE one (id INT)",
      "CREATE TABLE two (id INT)",
    ]);
  });

  it("loads the migration files in filename order", () => {
    const migrations = loadMigrations();

    expect(migrations.map((migration) => migration.name)).to.deep.equal([
      "001_baseline.sql",
      "002_phase5_favorites_and_recent_notes.sql",
      "003_phase6_archive_and_trash.sql",
      "004_phase7_tags_and_note_tags.sql",
      "005_reminders_notifications.sql",
      "006_profile_preferences.sql",
      "007_optional_note_category.sql",
    ]);
    expect(migrations[1].sql).to.include("CREATE TABLE IF NOT EXISTS favorites");
    expect(migrations[1].sql).to.include("recent_notes_user_note_unique");
    expect(migrations[2].sql).to.include("archived_at");
    expect(migrations[2].sql).to.include("trashed_at");
    expect(migrations[2].sql).to.include("notes_user_archive_trash_idx");
    expect(migrations[3].sql).to.include("note_tags");
    expect(migrations[3].sql).to.include("CREATE TABLE IF NOT EXISTS tags");
    expect(migrations[3].sql).to.include("CREATE TABLE IF NOT EXISTS note_tags");
    expect(migrations[4].sql).to.include("CREATE TABLE IF NOT EXISTS reminders");
    expect(migrations[4].sql).to.include("CREATE TABLE IF NOT EXISTS notifications");
    expect(migrations[5].sql).to.include("ai_suggestions_enabled");
    expect(migrations[6].sql).to.include("MODIFY COLUMN category");
    expect(migrations[6].sql).to.include("NULL DEFAULT NULL");
  });

  it("applies only pending migrations and records each filename", async () => {
    const query = sinon.stub();
    query.onCall(0).resolves([[], []]); // CREATE TABLE schema_migrations
    query.onCall(1).resolves([[{ name: "001_baseline.sql" }], []]);
    query.resolves([[], []]);

    const applied = await applyMigrations(
      { query },
      [
        { name: "001_baseline.sql", sql: "CREATE TABLE one (id INT);" },
        { name: "002_new.sql", sql: "CREATE TABLE two (id INT); CREATE INDEX idx ON two (id);" },
      ],
    );

    expect(applied).to.deep.equal(["002_new.sql"]);
    const executedSql = query.getCalls().map((call) => call.args[0]);
    expect(executedSql).to.include("CREATE TABLE two (id INT)");
    expect(executedSql).to.include("CREATE INDEX idx ON two (id)");
    expect(executedSql).to.not.include("CREATE TABLE one (id INT)");

    const recordCall = query.getCalls().find((call) => String(call.args[0]).startsWith("INSERT INTO schema_migrations"));
    expect(recordCall.args[1]).to.deep.equal({ replacements: ["002_new.sql"] });
  });

  it("does not record a migration when one of its statements fails", async () => {
    const query = sinon.stub();
    query.onCall(0).resolves([[], []]);
    query.onCall(1).resolves([[], []]);
    query.onCall(2).resolves([[], []]);
    query.onCall(3).rejects(new Error("bad SQL"));

    try {
      await applyMigrations(
        { query },
        [{ name: "001_broken.sql", sql: "CREATE TABLE a (id INT); CREATE TABLE b (id INT);" }],
      );
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.message).to.equal("bad SQL");
    }

    const insertCalls = query.getCalls().filter((call) => String(call.args[0]).startsWith("INSERT INTO"));
    expect(insertCalls).to.have.length(0);
  });
});
