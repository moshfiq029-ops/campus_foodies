const mongoose = require("mongoose");
const { ALLOWED_GRADES } = require("../utils/validators");

/**
 * Denormalised, always-current safety record per restaurant. It is refreshed
 * from the latest approved inspection so students can read one fast document.
 */
const foodSafetyRecordSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      unique: true,
      index: true,
    },
    hygiene_score: { type: Number, default: 70, min: 0, max: 100 },
    safety_status: { type: String, enum: ALLOWED_GRADES, default: "Under Observation" },
    last_inspected: Date,
    inspection_count: { type: Number, default: 0, min: 0 },
    last_inspection_id: { type: mongoose.Schema.Types.ObjectId, ref: "Inspection" },
    last_remarks: { type: String, trim: true, default: "" },
    last_officer_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    open_complaints: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

module.exports = { FoodSafetyRecord: mongoose.model("FoodSafetyRecord", foodSafetyRecordSchema) };
