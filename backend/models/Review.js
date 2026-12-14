const mongoose = require("mongoose");

const MODERATION_STATUS = ["visible", "hidden"];

const reviewSchema = new mongoose.Schema(
  {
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
    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be between 1 and 5"],
      max: [5, "Rating must be between 1 and 5"],
    },
    comment: { type: String, required: [true, "Review comment is required"], trim: true },
    owner_reply: { type: String, trim: true },
    owner_replied_at: Date,
    moderation_status: {
      type: String,
      enum: MODERATION_STATUS,
      default: "visible",
      index: true,
    },
    moderation_note: { type: String, trim: true },
  },
  { timestamps: true },
);

// One review per student per restaurant keeps the rating meaningful.
reviewSchema.index({ student_id: 1, restaurant_id: 1 }, { unique: true });
reviewSchema.index({ restaurant_id: 1, createdAt: -1 });

module.exports = {
  Review: mongoose.model("Review", reviewSchema),
  MODERATION_STATUS,
};
