const {
  User,
  Restaurant,
  FoodSafetyRecord,
  Notification,
  ChatbotMessage,
  ROLES,
  ACCOUNT_STATUS,
} = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { buildAdminStats, buildAdminReport } = require("../services/statsService");
const { notifyOwner, notifyUser } = require("../services/notificationService");
const { deleteReviewsAndRefreshRatings } = require("../services/restaurantService");
const settingsService = require("../services/settingsService");
const {
  requireEnum,
  requireString,
  optionalString,
  assertValidGrade,
  isAuthoritySecretValid,
  optionalBoolean,
  escapeRegex,
} = require("../utils/validators");
const { assertObjectId } = require("./restaurantController");

const AUTHORITY_ROLES = ["monitoring", "admin"];

/** GET /api/admin/stats */
const getStats = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildAdminStats() });
});

/** GET /api/admin/reports */
const getReports = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildAdminReport() });
});

/** GET /api/admin/restaurants?status=pending */
const listRestaurantsForApproval = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.approval_status = req.query.status;

  const restaurants = await Restaurant.find(filter)
    .populate("owner_id", "full_name email phone staff_id account_status")
    .populate("reviewed_by", "full_name")
    .sort({ approval_status: 1, createdAt: -1 });

  res.json({ success: true, data: { restaurants } });
});

/**
 * PATCH /api/admin/restaurants/:id/approval
 * Approving publishes the outlet; rejecting keeps it hidden with a reason.
 */
const reviewRestaurant = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "restaurant id");

  const decision = requireEnum(req.body.approval_status, "Approval status", [
    "approved",
    "rejected",
    "pending",
  ]);

  const restaurant = await Restaurant.findById(req.params.id).populate(
    "owner_id",
    "full_name email",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  restaurant.approval_status = decision;
  restaurant.approval_note = optionalString(req.body.approval_note, "Approval note", { max: 500 });
  restaurant.reviewed_by = req.user._id;
  restaurant.reviewed_at = new Date();

  // A newly approved outlet starts under observation until inspected.
  if (decision === "approved" && !restaurant.last_inspected) {
    restaurant.safety_status = "Under Observation";
  }

  await restaurant.save();

    if (decision !== "pending") {
      await notifyOwner({
        restaurantId: restaurant._id,
        type: "approval",
        title:
          decision === "approved"
            ? `${restaurant.restaurant_name} was approved`
            : `${restaurant.restaurant_name} was ${decision}`,
        body:
          restaurant.approval_note ||
          (decision === "approved"
            ? "Your outlet is now visible to students on Campus Foodies."
            : "Check the admin note for the reason and resubmit once resolved."),
        link: decision === "approved" ? "/owner/profile" : "/owner/outlets",
      });
    }

  res.json({
    success: true,
    message:
      decision === "approved"
        ? `${restaurant.restaurant_name} is now live for students.`
        : `${restaurant.restaurant_name} marked as ${decision}.`,
    data: { restaurant },
  });
});

/** PATCH /api/admin/restaurants/:id/safety - manual suspension / grade override. */
const overrideSafetyStatus = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "restaurant id");
  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  const previousStatus = restaurant.safety_status;
  restaurant.safety_status = assertValidGrade(req.body.safety_status);
  if (req.body.hygiene_score !== undefined && req.body.hygiene_score !== "") {
    const score = Number(req.body.hygiene_score);
    if (Number.isNaN(score)) throw ApiError.badRequest("Hygiene score must be a number.");
    restaurant.hygiene_score = Math.min(Math.max(score, 0), 100);
  }

  // The reason lives in its own field: approval_note is the registration
  // decision and must survive any number of grade overrides. `note` is
  // accepted as an alias for older clients.
  const reason = optionalString(req.body.reason ?? req.body.note, "Reason", { max: 500 });
  restaurant.safety_override = {
    reason,
    overridden_by: req.user._id,
    overridden_at: new Date(),
    previous_status: previousStatus,
  };

  await restaurant.save();

  await FoodSafetyRecord.updateOne(
    { restaurant_id: restaurant._id },
    {
      safety_status: restaurant.safety_status,
      hygiene_score: restaurant.hygiene_score,
      last_remarks: reason ? `Admin override: ${reason}` : "Admin override of the safety grade.",
      last_officer_id: req.user._id,
    },
    { upsert: true },
  );

  await notifyOwner({
    restaurantId: restaurant._id,
    type: "inspection",
    title: `Safety status updated to ${restaurant.safety_status}`,
    body: reason || "An administrator updated the food safety grade for your outlet.",
    link: "/owner/safety",
  });

  res.json({
    success: true,
    message: `Safety status set to "${restaurant.safety_status}".`,
    data: { restaurant },
  });
});

  /** POST /api/admin/notifications - broadcast an administrative update. */
  const broadcastNotification = asyncHandler(async (req, res) => {
    const title = requireString(req.body.title, "Title", { min: 3, max: 140 });
    const body = optionalString(req.body.body, "Message", { max: 600 }) || "";
    const role = req.body.role ? requireEnum(req.body.role, "Role", ROLES) : null;

    const filter = { account_status: "active" };
    if (role) filter.role = role;

    const recipients = await User.find(filter).select("_id");
    if (recipients.length === 0) throw ApiError.badRequest("No matching accounts to notify.");

    await Promise.all(
      recipients.map((user) =>
        notifyUser({
          userId: user._id,
          type: "admin",
          title,
          body,
          link: "/notifications",
        }),
      ),
    );

    res.status(201).json({
      success: true,
      message: `Notification sent to ${recipients.length} account(s).`,
      data: { recipients: recipients.length },
    });
  });

/** GET /api/admin/users?role=&search= */
const listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.account_status) filter.account_status = req.query.account_status;
  if (req.query.search) {
    const pattern = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
    filter.$or = [{ full_name: pattern }, { email: pattern }, { student_id: pattern }, { staff_id: pattern }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(300);
  res.json({ success: true, data: { users: users.map((user) => user.toPublicJSON()) } });
});

/** PATCH /api/admin/users/:id/role */
const assignRole = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound("User not found.");

  const role = requireEnum(req.body.role, "Role", ROLES);
  if (String(user._id) === String(req.user._id)) {
    throw ApiError.badRequest("You cannot change your own role.");
  }
  if (AUTHORITY_ROLES.includes(role) && !isAuthoritySecretValid(req.body.authority_code)) {
    throw ApiError.forbidden("Authority secret code is required to grant this role.");
  }
  if (role !== "student") user.student_id = undefined;
  if (!["owner", "monitoring", "admin"].includes(role)) user.staff_id = undefined;

  user.role = role;
  await user.save();

  res.json({
    success: true,
    message: `${user.full_name} is now a ${role}.`,
    data: { user: user.toPublicJSON() },
  });
});

/** PATCH /api/admin/users/:id/status */
const setAccountStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound("User not found.");
  if (String(user._id) === String(req.user._id)) {
    throw ApiError.badRequest("You cannot suspend your own account.");
  }

  user.account_status = requireEnum(req.body.account_status, "Account status", ACCOUNT_STATUS);
  await user.save();

  res.json({
    success: true,
    message:
      user.account_status === "suspended"
        ? `${user.full_name} has been suspended.`
        : `${user.full_name} is active again.`,
    data: { user: user.toPublicJSON() },
  });
});

/** POST /api/admin/users - create an authority account directly. */
const createStaffUser = asyncHandler(async (req, res) => {
  const role = requireEnum(req.body.role, "Role", AUTHORITY_ROLES);
  const email = requireString(req.body.email, "Email").toLowerCase();

  const exists = await User.findOne({ email });
  if (exists) throw ApiError.conflict("An account with this email already exists.");

  const user = new User({
    full_name: requireString(req.body.full_name, "Full name", { min: 3, max: 80 }),
    email,
    phone: requireString(req.body.phone, "Phone"),
    role,
    staff_id: requireString(req.body.staff_id, "Staff ID", { max: 40 }),
    department: optionalString(req.body.department, "Department", { max: 80 }),
  });

  await user.setPassword(requireString(req.body.password, "Password", { min: 6, max: 128 }));
  await user.save();

  res.status(201).json({
    success: true,
    message: `${role === "admin" ? "Administrator" : "Monitoring officer"} account created.`,
    data: { user: user.toPublicJSON() },
  });
});

/** DELETE /api/admin/users/:id */
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound("User not found.");
  if (String(user._id) === String(req.user._id)) {
    throw ApiError.badRequest("You cannot delete your own account.");
  }

  const ownedRestaurants = await Restaurant.countDocuments({ owner_id: user._id });
  if (ownedRestaurants > 0) {
    throw ApiError.badRequest(
      "This owner still has restaurants on the portal. Remove or reassign them first.",
    );
  }

  // Recompute every affected outlet's rating, then drop the account's
  // personal records. Complaints and inspections stay as audit history.
  await deleteReviewsAndRefreshRatings({ student_id: user._id });
  await Notification.deleteMany({ recipient_id: user._id });
  await ChatbotMessage.deleteMany({ user_id: user._id });
  await user.deleteOne();
  res.json({ success: true, message: "User account deleted." });
});

/** GET /api/admin/settings - platform toggles, stored in the settings collection. */
const getSettings = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { settings: await settingsService.getSettings() } });
});

/**
 * PUT /api/admin/settings - persists the toggles. Each one is enforced on the
 * server: auto-approval in restaurant registration, evidence on complaints,
 * the safety board on public reads, and maintenance mode on every write.
 */
const updateSettings = asyncHandler(async (req, res) => {
  const patch = {};
  settingsService.SETTING_KEYS.forEach((key) => {
    if (req.body[key] !== undefined) patch[key] = optionalBoolean(req.body[key]);
  });

  const settings = await settingsService.updateSettings(patch, req.user._id);
  res.json({ success: true, message: "System settings saved.", data: { settings } });
});

module.exports = {
  getStats,
  getReports,
  listRestaurantsForApproval,
  reviewRestaurant,
  overrideSafetyStatus,
  listUsers,
  assignRole,
  setAccountStatus,
  createStaffUser,
  deleteUser,
  getSettings,
  updateSettings,
    broadcastNotification,
};