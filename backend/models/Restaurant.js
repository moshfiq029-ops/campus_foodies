const mongoose = require("mongoose");
const { ALLOWED_GRADES } = require("../utils/validators");

const APPROVAL_STATUS = ["pending", "approved", "rejected"];
const DEFAULT_COVER_POSITION = "50% 50%";

const restaurantSchema = new mongoose.Schema(
  {
    owner_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    restaurant_name: {
      type: String,
      required: [true, "Restaurant name is required"],
      trim: true,
      index: true,
    },
    description: { type: String, trim: true, default: "" },
    trade_license: { type: String, required: true, trim: true },
    location_gate: { type: String, required: true, trim: true, index: true },
    address: { type: String, trim: true, default: "" },
    photo_url: { type: String, trim: true },
        // Facebook-style profile media. `photo_url` stays as the discovery-card
        // thumbnail; these two drive the public profile header.
        cover_photo_url: { type: String, trim: true },
        profile_photo_url: { type: String, trim: true },
        // CSS object-position ("X% Y%") chosen with the cover "Reposition"
        // tool. Presentation only: changing it never affects approval.
        cover_position: { type: String, trim: true, default: DEFAULT_COVER_POSITION },
    map_coordinates: { type: String, default: "23.876895, 90.317569" },
    contact_phone: { type: String, trim: true },
    opening_hours: { type: String, trim: true, default: "" },
    approval_status: {
      type: String,
      enum: APPROVAL_STATUS,
      default: "pending",
      index: true,
    },
    approval_note: { type: String, trim: true },
    reviewed_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewed_at: Date,
    // Set when an owner sends the outlet back for review: a rejected outlet
    // they corrected, or an approved one whose identity fields changed.
    resubmitted_at: Date,
    resubmission_count: { type: Number, default: 0, min: 0 },
    resubmission_reason: { type: String, trim: true },
    // Latest manual grade override. Kept apart from approval_note so an
    // override never erases the admin's registration decision.
    safety_override: {
      reason: { type: String, trim: true },
      overridden_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      overridden_at: Date,
      previous_status: { type: String, enum: ALLOWED_GRADES },
    },
    safety_status: {
      type: String,
      enum: ALLOWED_GRADES,
      default: "Under Observation",
      index: true,
    },
    hygiene_score: { type: Number, default: 70, min: 0, max: 100 },
    last_inspected: Date,
    // Denormalised rating cache, recomputed whenever reviews change.
    rating_average: { type: Number, default: 0, min: 0, max: 5 },
    rating_count: { type: Number, default: 0, min: 0 },
    complaint_count: { type: Number, default: 0, min: 0 },
        // Real analytics counter, incremented when a non-owner opens the profile.
        view_count: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

// A single owner can hold several outlets, but the same name cannot repeat
// for the same owner (avoids accidental duplicate registrations).
restaurantSchema.index({ owner_id: 1, restaurant_name: 1 }, { unique: true });
restaurantSchema.index({ restaurant_name: "text", location_gate: "text", address: "text" });

module.exports = {
  Restaurant: mongoose.model("Restaurant", restaurantSchema),
  APPROVAL_STATUS,
  DEFAULT_COVER_POSITION,
};
