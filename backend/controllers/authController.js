const {
  User,
  ROLES,
  Restaurant,
  Post,
  Notification,
  ChatbotMessage,
} = require("../models");
const { deleteReviewsAndRefreshRatings } = require("../services/restaurantService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { signToken } = require("../middleware/auth");
const {
  requireString,
  requireEmail,
  requirePassword,
  requirePhone,
  requireEnum,
  optionalString,
  isAuthoritySecretValid,
} = require("../utils/validators");
const { removeMediaFiles } = require("../utils/upload");

const AUTHORITY_ROLES = ["monitoring", "admin"];

/**
 * POST /api/auth/register
 * Students and owners self-register; authority roles require the campus code.
 */
const register = asyncHandler(async (req, res) => {
  const role = requireEnum(req.body.role, "Role", ROLES);

  if (AUTHORITY_ROLES.includes(role) && !isAuthoritySecretValid(req.body.authority_code)) {
    throw ApiError.forbidden("Invalid authority secret code for this role.");
  }

  const email = requireEmail(req.body.email);
  const existing = await User.findOne({ email });
  if (existing) throw ApiError.conflict("An account with this email already exists.");

  const user = new User({
    full_name: requireString(req.body.full_name, "Full name", { min: 3, max: 80 }),
    email,
    phone: requirePhone(req.body.phone),
    role,
    student_id: optionalString(req.body.student_id, "Student ID", { max: 40 }),
    department: optionalString(req.body.department, "Department", { max: 80 }),
    staff_id: optionalString(req.body.staff_id, "Staff ID", { max: 40 }),
  });

  if (role === "student" && !user.student_id) {
    throw ApiError.badRequest("Student ID is required for student registration.");
  }
  if (role === "owner" && !user.staff_id) {
    throw ApiError.badRequest("Trade / NID number is required for owner registration.");
  }
  if (AUTHORITY_ROLES.includes(role) && !user.staff_id) {
    throw ApiError.badRequest("Official staff ID is required for authority registration.");
  }

  await user.setPassword(requirePassword(req.body.password));
  await user.save();

  res.status(201).json({
    success: true,
    message:
      role === "owner"
        ? "Account created. Register your restaurant, then wait for admin approval."
        : "Account created successfully.",
    data: { user: user.toPublicJSON(), token: signToken(user) },
  });
});

/** POST /api/auth/login */
const login = asyncHandler(async (req, res) => {
  const email = requireEmail(req.body.email);
  const password = requirePassword(req.body.password);

  // One message for "no such email" and "wrong password", so the login form
  // cannot be used to discover which addresses have accounts.
  const invalid = () => ApiError.unauthorized("Invalid email or password.");

  const user = await User.findOne({ email }).select("+password_hash");
  if (!user) throw invalid();

  const matches = await user.verifyPassword(password);
  if (!matches) throw invalid();

  if (user.account_status === "suspended")
    throw ApiError.forbidden("This account has been suspended by the administrator.");

  user.last_login_at = new Date();
  await user.save();

  res.json({
    success: true,
    message: `Welcome back, ${user.full_name.split(" ")[0]}!`,
    data: { user: user.toPublicJSON(), token: signToken(user) },
  });
});

/** GET /api/auth/me */
const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user.toPublicJSON() } });
});

/** GET /api/auth/authority-check?code=... - validates the campus code in the UI */
const authorityCheck = asyncHandler(async (req, res) => {
  const valid = isAuthoritySecretValid(req.query.code);
  res.json({ success: true, data: { valid } });
});

/** PATCH /api/auth/me */
const updateProfile = asyncHandler(async (req, res) => {
  const user = req.user;

  if (req.body.full_name !== undefined)
    user.full_name = requireString(req.body.full_name, "Full name", { min: 3, max: 80 });
  if (req.body.phone !== undefined) user.phone = requirePhone(req.body.phone);
  if (req.body.department !== undefined)
    user.department = optionalString(req.body.department, "Department", { max: 80 });

  await user.save();
  res.json({ success: true, message: "Profile updated.", data: { user: user.toPublicJSON() } });
});

/** PATCH /api/auth/password */
const changePassword = asyncHandler(async (req, res) => {
  const current = requireString(req.body.current_password, "Current password");
  const next = requirePassword(req.body.new_password);

  const user = await User.findById(req.user._id).select("+password_hash");
  const matches = await user.verifyPassword(current);
  if (!matches) throw ApiError.badRequest("Current password is incorrect.");

  if (await user.verifyPassword(next)) {
    throw ApiError.badRequest("Choose a new password that is different from the current one.");
  }

  await user.setPassword(next);
  // Back-dated by a second so the token issued below (iat is in whole seconds)
  // stays valid while every earlier session is signed out.
  user.password_changed_at = new Date(Date.now() - 1000);
  await user.save();

  res.json({
    success: true,
    message: "Password updated. Other devices have been signed out.",
    data: { user: user.toPublicJSON(), token: signToken(user) },
  });
});

/** PATCH /api/auth/email */
const changeEmail = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password_hash");
  if (!user) throw ApiError.notFound("Account not found.");

  const matches = await user.verifyPassword(
    requireString(req.body.current_password, "Current password"),
  );
  if (!matches) throw ApiError.badRequest("Current password is incorrect.");

  const email = requireEmail(req.body.email);
  if (email === user.email) throw ApiError.badRequest("That is already your email address.");

  const taken = await User.findOne({ email, _id: { $ne: user._id } });
  if (taken) throw ApiError.conflict("An account with this email already exists.");

  // Verification mail dispatch is not configured in this deployment, so the
  // address changes right after the password re-check. Wire a mail provider and
  // gate this behind a confirmation token before using it in production.
  user.email = email;
  await user.save();

  res.json({
    success: true,
    message: "Email address updated.",
    data: { user: user.toPublicJSON(), token: signToken(user) },
  });
});

/**
 * DELETE /api/auth/account
 * Self-service deletion. Owners must remove their outlets first so no orphaned
 * restaurant data can be left behind.
 */
const deleteAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password_hash");
  if (!user) throw ApiError.notFound("Account not found.");

  const matches = await user.verifyPassword(requireString(req.body.password, "Password"));
  if (!matches) throw ApiError.badRequest("Password is incorrect.");

  const owned = await Restaurant.countDocuments({ owner_id: user._id });
  if (owned > 0) {
    throw ApiError.badRequest(
      "Delete your restaurant listing before closing this account.",
    );
  }

  const posts = await Post.find({ author_id: user._id }).select("media");

  // Recomputes each affected outlet's rating so it stops counting these reviews.
  await deleteReviewsAndRefreshRatings({ student_id: user._id });
  await Post.deleteMany({ author_id: user._id });
  await Notification.deleteMany({ recipient_id: user._id });
  await ChatbotMessage.deleteMany({ user_id: user._id });
  await user.deleteOne();
  posts.forEach((post) => removeMediaFiles(post.media));

  res.json({ success: true, message: "Your account has been deleted." });
});

module.exports = {
  register,
  login,
  me,
  authorityCheck,
  updateProfile,
  changePassword,
  changeEmail,
  deleteAccount,
};