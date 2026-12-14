const mongoose = require("mongoose");
const { ALLOWED_GRADES } = require("../utils/validators");

const INSPECTION_TYPES = ["Routine", "Complaint Follow-up", "Re-inspection"];

const inspectionSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    officer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    complaint_id: { type: mongoose.Schema.Types.ObjectId, ref: "Complaint" },
    inspection_type: { type: String, enum: INSPECTION_TYPES, default: "Routine" },
    kitchen_score: {
      type: Number,
      required: true,
      min: [0, "Kitchen score cannot be negative"],
      max: [50, "Kitchen score cannot exceed 50"],
    },
    storage_score: {
      type: Number,
      required: true,
      min: [0, "Storage score cannot be negative"],
      max: [50, "Storage score cannot exceed 50"],
    },
    total_score: { type: Number, required: true, min: 0, max: 100 },
    decision_status: { type: String, enum: ALLOWED_GRADES, required: true },
    remarks: { type: String, required: [true, "Inspection remarks are required"], trim: true },
    evidence_photo: { type: String, trim: true },
    inspected_at: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

inspectionSchema.index({ restaurant_id: 1, inspected_at: -1 });

module.exports = {
  Inspection: mongoose.model("Inspection", inspectionSchema),
  INSPECTION_TYPES,
};
