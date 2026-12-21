const { expect } = require("chai");
const sinon = require("sinon");
const AppError = require("../../src/utils/AppError");
const reminderRepository = require("../../src/repositories/reminder.repository");
const notificationRepository = require("../../src/repositories/notification.repository");
const noteRepository = require("../../src/repositories/note.repository");
const reminderService = require("../../src/services/reminder.service");

describe("reminder.service", () => {
  afterEach(() => sinon.restore());

  it("computes the next daily, weekly, monthly and custom occurrence", () => {
    const base = new Date("2026-01-10T09:00:00.000Z");
    const after = new Date("2026-01-10T09:01:00.000Z");

    expect(reminderService.computeNextOccurrence(base, "daily", 1, after).toISOString()).to.equal(
      "2026-01-11T09:00:00.000Z",
    );
    expect(reminderService.computeNextOccurrence(base, "weekly", 1, after).toISOString()).to.equal(
      "2026-01-17T09:00:00.000Z",
    );
    expect(reminderService.computeNextOccurrence(base, "monthly", 1, after).toISOString()).to.equal(
      "2026-02-10T09:00:00.000Z",
    );
    expect(reminderService.computeNextOccurrence(base, "custom", 3, after).toISOString()).to.equal(
      "2026-01-13T09:00:00.000Z",
    );
    expect(reminderService.computeNextOccurrence(base, "none", 1, after)).to.equal(null);
  });

  it("skips missed occurrences so an overdue recurring reminder advances into the future", () => {
    const base = new Date("2026-01-01T09:00:00.000Z");
    const after = new Date("2026-01-10T12:00:00.000Z");
    const next = reminderService.computeNextOccurrence(base, "daily", 1, after);
    expect(next.toISOString()).to.equal("2026-01-11T09:00:00.000Z");
  });

  it("validates timezone and recurrence input", () => {
    expect(reminderService.validateTimezone("Asia/Karachi")).to.equal("Asia/Karachi");
    expect(() => reminderService.validateTimezone("Not/AZone")).to.throw(AppError);
    expect(() => reminderService.normalizeRecurrence("hourly")).to.throw(AppError);
    expect(reminderService.normalizeRecurrenceInterval(5, "custom")).to.equal(5);
    expect(reminderService.normalizeRecurrenceInterval(5, "daily")).to.equal(1);
  });

  it("creates a reminder only when the linked note belongs to the user", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);
    try {
      await reminderService.create(9, {
        title: "Review",
        remindAt: "2026-02-01T10:00:00.000Z",
        timezone: "UTC",
        noteId: 44,
      });
      expect.fail("expected not found");
    } catch (error) {
      expect(error).to.be.instanceOf(AppError);
      expect(error.statusCode).to.equal(404);
    }
  });

  it("creates a recurring reminder with a series id and normalized fields", async () => {
    const create = sinon.stub(reminderRepository, "create").resolves({ id: 1 });
    sinon.stub(reminderRepository, "findOneByUser").resolves({ id: 1, title: "Stand-up" });
    await reminderService.create(9, {
      title: "  Stand-up  ",
      remindAt: "2026-02-01T10:00:00.000Z",
      timezone: "Asia/Karachi",
      recurrence: "custom",
      recurrenceInterval: 4,
    });
    const args = create.firstCall.args[0];
    expect(args.userId).to.equal(9);
    expect(args.title).to.equal("Stand-up");
    expect(args.recurrence).to.equal("custom");
    expect(args.recurrenceInterval).to.equal(4);
    expect(args.seriesId).to.be.a("string");
    expect(args.timezone).to.equal("Asia/Karachi");
  });

  it("lists reminders scoped to the authenticated user", async () => {
    const findAll = sinon.stub(reminderRepository, "findAllByUser").resolves([]);
    await reminderService.list(12, { scope: "overdue" });
    expect(findAll.firstCall.args[0]).to.equal(12);
    expect(findAll.firstCall.args[1].scope).to.equal("overdue");
  });

  it("hides another user's reminder as 404 on edit, snooze and delete", async () => {
    sinon.stub(reminderRepository, "findOneByUser").resolves(null);
    sinon.stub(reminderRepository, "withTransaction").callsFake((handler) => handler({ id: "tx" }));
    sinon.stub(reminderRepository, "findByIdForUpdate").resolves(null);
    for (const action of [
      () => reminderService.update(9, 5, { title: "Mine" }),
      () => reminderService.snooze(9, 5, 10),
      () => reminderService.complete(9, 5, true),
      () => reminderService.remove(9, 5),
    ]) {
      try {
        await action();
        expect.fail("expected not found");
      } catch (error) {
        expect(error).to.be.instanceOf(AppError);
        expect(error.statusCode).to.equal(404);
      }
    }
  });

  it("completing a recurring reminder creates exactly the next occurrence in one transaction", async () => {
    const past = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const current = {
      id: 7,
      userId: 9,
      noteId: null,
      title: "Daily review",
      description: "Review inbox",
      remindAt: past,
      timezone: "UTC",
      recurrence: "daily",
      recurrenceInterval: 1,
      seriesId: "series-1",
      completedAt: null,
    };
    const next = { ...current, id: 8, remindAt: new Date(Date.now() + 24 * 60 * 60 * 1000) };

    sinon.stub(reminderRepository, "withTransaction").callsFake((handler) => handler({ id: "tx" }));
    sinon.stub(reminderRepository, "findByIdForUpdate").resolves(current);
    sinon.stub(reminderRepository, "update").resolves();
    sinon.stub(reminderRepository, "findOccurrence").resolves(null);
    const create = sinon.stub(reminderRepository, "create").resolves(next);
    sinon.stub(notificationRepository, "markReminderRead").resolves();
    const findOneByUser = sinon.stub(reminderRepository, "findOneByUser");
    findOneByUser.withArgs(7, 9).resolves({ ...current, completedAt: new Date() });
    findOneByUser.withArgs(8, 9).resolves(next);

    const result = await reminderService.complete(9, 7, true);

    expect(create.calledOnce).to.equal(true);
    const nextArgs = create.firstCall.args[0];
    expect(nextArgs.seriesId).to.equal("series-1");
    expect(nextArgs.recurrence).to.equal("daily");
    expect(new Date(nextArgs.remindAt).getTime()).to.be.greaterThan(Date.now());
    expect(result.nextReminder.id).to.equal(8);
  });

  it("does not create a next occurrence for a non-recurring reminder", async () => {
    const current = {
      id: 3,
      userId: 9,
      remindAt: new Date(Date.now() + 60000),
      recurrence: "none",
      recurrenceInterval: 1,
      seriesId: null,
      completedAt: null,
    };
    sinon.stub(reminderRepository, "withTransaction").callsFake((handler) => handler({ id: "tx" }));
    sinon.stub(reminderRepository, "findByIdForUpdate").resolves(current);
    sinon.stub(reminderRepository, "update").resolves();
    const create = sinon.stub(reminderRepository, "create");
    sinon.stub(notificationRepository, "markReminderRead").resolves();
    sinon.stub(reminderRepository, "findOneByUser").resolves({ ...current, completedAt: new Date() });

    const result = await reminderService.complete(9, 3, true);

    expect(create.called).to.equal(false);
    expect(result.nextReminder).to.equal(null);
  });

  it("scheduler skips duplicate delivery for the same reminder occurrence", async () => {
    const now = new Date("2026-03-01T10:00:00.000Z");
    const candidate = {
      id: 11,
      userId: 4,
      remindAt: new Date("2026-03-01T09:00:00.000Z"),
      completedAt: null,
      user: { notificationsEnabled: true, notifyUpcoming: true },
    };
    sinon.stub(reminderRepository, "findDueForProcessing").resolves([candidate]);
    sinon.stub(reminderRepository, "findUpcomingForNotification").resolves([]);
    sinon.stub(reminderRepository, "withTransaction").callsFake((handler) => handler({ id: "tx" }));
    sinon.stub(reminderRepository, "findByIdForUpdate").resolves(candidate);
    sinon.stub(notificationRepository, "findByOccurrence").resolves({ id: 1 });
    const createNotification = sinon.stub(notificationRepository, "createForOccurrence");

    const summary = await reminderService.processDueReminders({ now });

    expect(createNotification.called).to.equal(false);
    expect(summary.dueProcessed).to.equal(0);
  });

  it("scheduler creates one delivered notification for a missed reminder", async () => {
    const now = new Date("2026-03-01T10:00:00.000Z");
    const candidate = {
      id: 12,
      userId: 4,
      title: "Pay invoice",
      description: null,
      remindAt: new Date("2026-03-01T09:00:00.000Z"),
      completedAt: null,
      user: { notificationsEnabled: true, notifyUpcoming: true },
    };
    sinon.stub(reminderRepository, "findDueForProcessing").resolves([candidate]);
    sinon.stub(reminderRepository, "findUpcomingForNotification").resolves([]);
    sinon.stub(reminderRepository, "withTransaction").callsFake((handler) => handler({ id: "tx" }));
    sinon.stub(reminderRepository, "findByIdForUpdate").resolves(candidate);
    sinon.stub(notificationRepository, "findByOccurrence").resolves(null);
    const createNotification = sinon.stub(notificationRepository, "createForOccurrence").resolves({ created: true });

    const summary = await reminderService.processDueReminders({ now });

    expect(summary.dueProcessed).to.equal(1);
    expect(createNotification.calledOnce).to.equal(true);
    const values = createNotification.firstCall.args[0];
    expect(values.reminderId).to.equal(12);
    expect(values.userId).to.equal(4);
    expect(values.kind).to.equal("reminder_due");
    expect(values.deliveryStatus).to.equal("delivered");
    expect(values.missed).to.equal(true);
    expect(values.scheduledFor).to.equal(candidate.remindAt);
  });
});
