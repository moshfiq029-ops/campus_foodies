const mongoose = require("mongoose");

/** Every admin toggle, with its default. The keys double as the API contract. */
const SETTING_DEFAULTS = Object.freeze({
  auto_approve_restaurants: false,
  require_evidence_for_complaint: false,
  public_safety_board: true,
  maintenance_mode: false,
});

/**
 * Platform-wide settings stored as a single document (key "global") so admin
 * toggles survive restarts and every API process reads the same values.
 */
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    auto_approve_restaurants: { type: Boolean, default: SETTING_DEFAULTS.auto_approve_restaurants },
    require_evidence_for_complaint: {
      type: Boolean,
      default: SETTING_DEFAULTS.require_evidence_for_complaint,
    },
    public_safety_board: { type: Boolean, default: SETTING_DEFAULTS.public_safety_board },
    maintenance_mode: { type: Boolean, default: SETTING_DEFAULTS.maintenance_mode },
    updated_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

module.exports = { Setting: mongoose.model("Setting", settingSchema), SETTING_DEFAULTS };
