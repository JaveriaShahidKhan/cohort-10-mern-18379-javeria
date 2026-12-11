// Every API route is mounted here, under /api.
const router = require("express").Router();
const authRoutes = require("./auth.routes");
const noteRoutes = require("./note.routes");

router.get("/health", (req, res) => {
  res.json({ success: true, message: "OK" });
});

router.use("/auth", authRoutes);
router.use("/notes", noteRoutes);

module.exports = router;
