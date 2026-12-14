const express = require("express");
const inspectionController = require("../controllers/inspectionController");
const { protect, requireRole } = require("../middleware/auth");
const { upload } = require("../utils/upload");

const router = express.Router();

router.use(protect);

router.post(
  "/",
  requireRole("monitoring", "admin"),
  upload.single("evidence"),
  inspectionController.createInspection,
);
router.get("/", inspectionController.listInspections);
router.get("/:id", inspectionController.getInspection);

module.exports = router;