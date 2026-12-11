// Every API route is mounted here, under /api.
const router = require("express").Router();

router.get("/health", (req, res) => {
  res.json({ success: true, message: "OK" });
});

// Phase 3 mounts /auth here, phase 4 mounts /notes.

module.exports = router;
