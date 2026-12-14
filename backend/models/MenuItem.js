const mongoose = require("mongoose");

const FOOD_CATEGORIES = [
  "Rice & Biryani",
  "Snacks & Fast Food",
  "Breakfast",
  "Beverages",
  "Dessert",
  "Combo Package",
  "Other",
];

const menuItemSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    food_name: { type: String, required: [true, "Food name is required"], trim: true },
    description: { type: String, trim: true, default: "" },
    category: { type: String, enum: FOOD_CATEGORIES, default: "Other" },
    price: { type: Number, required: [true, "Price is required"], min: [1, "Price must be positive"] },
    photo_url: { type: String, trim: true },
    is_available: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

menuItemSchema.index({ restaurant_id: 1, food_name: 1 }, { unique: true });

module.exports = { MenuItem: mongoose.model("MenuItem", menuItemSchema), FOOD_CATEGORIES };
