const express = require("express");
const dashboardController = require("../controllers/dashboardController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/public", dashboardController.publicDashboard);

router.get("/student", protect, requireRole("student"), dashboardController.studentDashboard);
router.get("/owner", protect, requireRole("owner"), dashboardController.ownerDashboard);
router.get(
  "/monitoring",
  protect,
  requireRole("monitoring", "admin"),
  dashboardController.monitoringDashboard,
);

module.exports = router;