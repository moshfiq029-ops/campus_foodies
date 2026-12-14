const mongoose = require("mongoose");

const offerSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    title: { type: String, required: [true, "Offer title is required"], trim: true },
    description: { type: String, trim: true, default: "" },
    discount_percent: { type: Number, min: 0, max: 100, default: 0 },
    valid_until: { type: Date, required: true, index: true },
    is_active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

offerSchema.index({ restaurant_id: 1, is_active: 1, valid_until: -1 });

offerSchema.virtual("is_live").get(function isLive() {
  return this.is_active && this.valid_until > new Date();
});

offerSchema.set("toJSON", { virtuals: true });
offerSchema.set("toObject", { virtuals: true });

module.exports = { Offer: mongoose.model("Offer", offerSchema) };
