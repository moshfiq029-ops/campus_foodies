const mongoose = require("mongoose");

const NOTIFICATION_TYPES = ["review", "complaint", "approval", "inspection", "admin"];

/**
 * Persistent in-app notification. Only the recipient may read or mark it, which
 * the controller enforces with `recipient_id: req.user._id` filters.
 */
const notificationSchema = new mongoose.Schema(
  {
    recipient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: { type: String, enum: NOTIFICATION_TYPES, default: "admin", index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, trim: true, maxlength: 600, default: "" },
    // In-app route the notification refers to (e.g. /owner/reviews).
    link: { type: String, trim: true, default: "" },
    restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant" },
    is_read: { type: Boolean, default: false, index: true },
    read_at: Date,
  },
  { timestamps: true },
);

notificationSchema.index({ recipient_id: 1, is_read: 1, createdAt: -1 });

module.exports = {
  Notification: mongoose.model("Notification", notificationSchema),
  NOTIFICATION_TYPES,
};