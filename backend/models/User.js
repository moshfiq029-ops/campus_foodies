const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const ROLES = ["student", "owner", "monitoring", "admin"];
const ACCOUNT_STATUS = ["active", "suspended"];

const userSchema = new mongoose.Schema(
  {
    full_name: { type: String, required: [true, "Full name is required"], trim: true },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, required: [true, "Phone number is required"], trim: true },
    password_hash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true, index: true },
    student_id: { type: String, trim: true },
    department: { type: String, trim: true },
    staff_id: { type: String, trim: true },
    account_status: {
      type: String,
      enum: ACCOUNT_STATUS,
      default: "active",
      index: true,
    },
    last_login_at: Date,
    // Tokens signed before this instant are refused (see middleware/auth.js).
    password_changed_at: Date,
  },
  { timestamps: true },
);

userSchema.index({ email: 1, role: 1 });

userSchema.methods.setPassword = async function setPassword(plainPassword) {
  this.password_hash = await bcrypt.hash(plainPassword, 10);
};

userSchema.methods.verifyPassword = function verifyPassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.password_hash);
};

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    _id: this._id,
    full_name: this.full_name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    student_id: this.student_id,
    department: this.department,
    staff_id: this.staff_id,
    account_status: this.account_status,
    created_at: this.createdAt,
  };
};

module.exports = {
  User: mongoose.model("User", userSchema),
  ROLES,
  ACCOUNT_STATUS,
};
