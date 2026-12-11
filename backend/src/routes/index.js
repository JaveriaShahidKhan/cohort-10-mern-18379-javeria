// Every API route is mounted here, under /api.
const router = require("express").Router();
const authRoutes = require("./auth.routes");

router.get("/health", (req, res) => {
  res.json({ success: true, message: "OK" });
});

router.use("/auth", authRoutes);

// Phase 4 mounts /notes here.

module.exports = router;
