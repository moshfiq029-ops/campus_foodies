const { Evidence, Complaint, EVIDENCE_STATUS } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { fileUrl, removeUploadedFile } = require("../utils/upload");
const { optionalString, requireEnum } = require("../utils/validators");
const { assertObjectId } = require("./restaurantController");

/** GET /api/evidence - monitoring queue of submitted evidence. */
const listEvidence = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const evidence = await Evidence.find(filter)
    .populate({
      path: "complaint_id",
      select: "ticket_code status issue_category details restaurant_id student_id createdAt",
      populate: [
        { path: "restaurant_id", select: "restaurant_name location_gate safety_status" },
        { path: "student_id", select: "full_name student_id department" },
      ],
    })
    .populate("submitted_by", "full_name role student_id")
    .populate("verified_by", "full_name staff_id")
    .sort({ createdAt: -1 })
    .limit(200);

  res.json({ success: true, data: { evidence } });
});

/** POST /api/complaints/:complaintId/evidence - extra evidence on a ticket. */
const addEvidence = asyncHandler(async (req, res) => {
  assertObjectId(req.params.complaintId, "complaint id");
  if (!req.file) throw ApiError.badRequest("An image file is required.");

  const complaint = await Complaint.findById(req.params.complaintId);
  if (!complaint) throw ApiError.notFound("Complaint not found.");
  if (String(complaint.student_id) !== String(req.user._id) && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only attach evidence to your own complaint.");
  }

  const evidence = await Evidence.create({
    complaint_id: complaint._id,
    submitted_by: req.user._id,
    file_url: fileUrl(req.file),
    file_type: "image",
    caption: optionalString(req.body.caption, "Caption", { max: 300 }) || "",
    status: "Submitted",
  });

  if (!complaint.evidence_photo) {
    complaint.evidence_photo = evidence.file_url;
    await complaint.save();
  }

  res.status(201).json({ success: true, message: "Evidence uploaded.", data: { evidence } });
});

/** PATCH /api/evidence/:id/verify - officer verifies or rejects evidence. */
const verifyEvidence = asyncHandler(async (req, res) => {
  const evidence = await Evidence.findById(req.params.id);
  if (!evidence) throw ApiError.notFound("Evidence not found.");

  evidence.status = requireEnum(req.body.status, "Evidence status", EVIDENCE_STATUS);
  evidence.verification_note = optionalString(req.body.verification_note, "Verification note", { max: 500 });
  evidence.verified_by = req.user._id;
  evidence.verified_at = new Date();
  await evidence.save();

  res.json({
    success: true,
    message: `Evidence marked as "${evidence.status}".`,
    data: { evidence },
  });
});

/** DELETE /api/evidence/:id */
const deleteEvidence = asyncHandler(async (req, res) => {
  const evidence = await Evidence.findById(req.params.id);
  if (!evidence) throw ApiError.notFound("Evidence not found.");

  if (String(evidence.submitted_by) !== String(req.user._id) && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only delete evidence you uploaded.");
  }

  removeUploadedFile(evidence.file_url);
  await evidence.deleteOne();
  res.json({ success: true, message: "Evidence deleted." });
});

module.exports = { listEvidence, addEvidence, verifyEvidence, deleteEvidence };