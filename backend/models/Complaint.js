const mongoose = require("mongoose");

const COMPLAINT_CATEGORIES = [
  "Stale / Spoiled Food",
  "Unhygienic Kitchen",
  "Overcharging",
  "Foreign Object in Food",
  "Other",
];

const COMPLAINT_STATUS = [
  "Pending Verification",
  "Under Inspection",
  "Resolved",
  "Dismissed",
];

const complaintSchema = new mongoose.Schema(
  {
    ticket_code: { type: String, required: true, unique: true, index: true },
    student_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    issue_category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: true,
    },
    details: { type: String, required: [true, "Complaint details are required"], trim: true },
    evidence_photo: { type: String, trim: true },
    status: {
      type: String,
      enum: COMPLAINT_STATUS,
      default: "Pending Verification",
      index: true,
    },
    // Officer who verified / processed the grievance.
    verified_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    authority_note: { type: String, trim: true },
    resolved_at: Date,
  },
  { timestamps: true },
);

complaintSchema.index({ status: 1, createdAt: -1 });

module.exports = {
  Complaint: mongoose.model("Complaint", complaintSchema),
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUS,
};
