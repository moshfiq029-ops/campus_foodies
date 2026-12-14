const mongoose = require("mongoose");

/** Photos uploaded by students for a restaurant (food gallery / evidence of quality). */
const foodPhotoSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    uploaded_by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    file_url: { type: String, required: true },
    caption: { type: String, trim: true, default: "" },
    is_approved: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

foodPhotoSchema.index({ restaurant_id: 1, createdAt: -1 });

module.exports = { FoodPhoto: mongoose.model("FoodPhoto", foodPhotoSchema) };