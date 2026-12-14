const express = require("express");
const complaintController = require("../controllers/complaintController");
const evidenceController = require("../controllers/evidenceController");
const { protect, optionalAuth, requireRole } = require("../middleware/auth");
const { trackLimiter } = require("../middleware/rateLimit");
const { upload } = require("../utils/upload");

const router = express.Router();

/*
 * Public ticket tracking, declared before router.use(protect). Anyone holding
 * a ticket code sees its status; only the submitter, staff and the outlet's
 * owner get the full record (see trackComplaint).
 */
router.get("/track/:ticketCode", trackLimiter, optionalAuth, complaintController.trackComplaint);

router.use(protect);

router.get("/", complaintController.listComplaints);
router.get("/stats", complaintController.complaintStats);
router.post(
  "/",
  requireRole("student"),
  upload.single("evidence"),
  complaintController.createComplaint,
);
router.get("/:id", complaintController.getComplaint);
router.patch("/:id/status", requireRole("monitoring", "admin"), complaintController.updateComplaintStatus);
router.delete("/:id", complaintController.deleteComplaint);
router.post(
  "/:complaintId/evidence",
  upload.single("evidence"),
  evidenceController.addEvidence,
);

module.exports = router;