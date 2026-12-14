const mongoose = require("mongoose");

const SUPPLY_CATEGORIES = [
  "Poultry & Meat",
  "Cooking Oil & Spices",
  "Rice & Grains",
  "Drinking Water Jar",
  "Fresh Vegetables",
  "Other",
];

const AUDIT_STATUS = ["Pending Check", "Verified", "Flagged"];

const supplierSchema = new mongoose.Schema(
  {
    restaurant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    category: { type: String, enum: SUPPLY_CATEGORIES, required: true },
    supplier_name: { type: String, required: [true, "Supplier name is required"], trim: true },
    contact_license: { type: String, required: [true, "Vendor contact or license is required"], trim: true },
    audit_status: { type: String, enum: AUDIT_STATUS, default: "Pending Check", index: true },
    audited_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    audit_note: { type: String, trim: true },
  },
  { timestamps: true },
);

supplierSchema.index({ restaurant_id: 1, supplier_name: 1 }, { unique: true });

module.exports = {
  Supplier: mongoose.model("Supplier", supplierSchema),
  SUPPLY_CATEGORIES,
  AUDIT_STATUS,
};
