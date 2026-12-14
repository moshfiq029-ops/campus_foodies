const mongoose = require("mongoose");

const EVIDENCE_STATUS = ["Submitted", "Verified", "Rejected"];

/**
 * Evidence submitted alongside a complaint (photo/video/document) that the
 * monitoring team must verify before an inspection is carried out.
 */
const evidenceSchema = new mongoose.Schema(
  {
    complaint_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Complaint",
      required: true,
      index: true,
    },
    submitted_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    file_url: { type: String, required: true },
    file_type: { type: String, default: "image" },
    caption: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: EVIDENCE_STATUS,
      default: "Submitted",
      index: true,
    },
    verified_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    verified_at: Date,
    verification_note: { type: String, trim: true },
  },
  { timestamps: true },
);

module.exports = {
  Evidence: mongoose.model("Evidence", evidenceSchema),
  EVIDENCE_STATUS,
};
