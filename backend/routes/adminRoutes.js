const express = require("express");
const adminController = require("../controllers/adminController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(protect, requireRole("admin"));

router.get("/stats", adminController.getStats);
router.get("/reports", adminController.getReports);

router.get("/restaurants", adminController.listRestaurantsForApproval);
router.patch("/restaurants/:id/approval", adminController.reviewRestaurant);
router.patch("/restaurants/:id/safety", adminController.overrideSafetyStatus);

router.get("/users", adminController.listUsers);
router.post("/users", adminController.createStaffUser);
router.patch("/users/:id/role", adminController.assignRole);
router.patch("/users/:id/status", adminController.setAccountStatus);
router.delete("/users/:id", adminController.deleteUser);

router.get("/settings", adminController.getSettings);
router.put("/settings", adminController.updateSettings);

router.post("/notifications", adminController.broadcastNotification);

module.exports = router;