const mongoose = require("mongoose");

const MEDIA_TYPES = ["image", "video"];

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    type: { type: String, enum: MEDIA_TYPES, default: "image" },
    // Original upload name, shown in the management UI only.
    original_name: { type: String, trim: true, default: "" },
  },
  { _id: true },
);

/**
 * Owner-authored social post shown on the restaurant's public profile.
 * `restaurant_id` is the ownership anchor: every write is authorised against
 * the authenticated owner of that restaurant, never a client-supplied id.
 */
const postSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    author_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    body: { type: String, trim: true, maxlength: 2000, default: "" },
    media: { type: [mediaSchema], default: [] },
    is_published: { type: Boolean, default: true, index: true },
    edited_at: { type: Date },
  },
  { timestamps: true },
);

// Public feed reads newest-first per restaurant; the compound index also
// serves the owner's compose list and the media gallery scan.
postSchema.index({ restaurant_id: 1, createdAt: -1 });

postSchema.pre("validate", function requireContent() {
  const hasBody = Boolean(this.body && this.body.trim().length);
  const hasMedia = Array.isArray(this.media) && this.media.length > 0;
  if (!hasBody && !hasMedia) {
    this.invalidate("body", "A post needs text or at least one photo/video.");
  }
});

module.exports = { Post: mongoose.model("Post", postSchema), MEDIA_TYPES };