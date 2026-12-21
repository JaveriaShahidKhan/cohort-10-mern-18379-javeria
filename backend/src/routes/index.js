// Every API route is mounted here, under /api.
const router = require("express").Router();
const authRoutes = require("./auth.routes");
const noteRoutes = require("./note.routes");
const tagRoutes = require("./tag.routes");
const reminderRoutes = require("./reminder.routes");
const notificationRoutes = require("./notification.routes");

router.get("/health", (req, res) => {
  res.json({ success: true, message: "OK" });
});

router.use("/auth", authRoutes);
router.use("/tags", tagRoutes);
router.use("/reminders", reminderRoutes);
router.use("/notifications", notificationRoutes);
router.use("/notes", noteRoutes);

module.exports = router;
