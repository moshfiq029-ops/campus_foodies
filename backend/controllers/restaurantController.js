const mongoose = require("mongoose");
const {
  Restaurant,
  User,
  MenuItem,
  Review,
  Offer,
  Inspection,
  FoodSafetyRecord,
  Complaint,
} = require("../models");
const { DEFAULT_COVER_POSITION } = require("../models/Restaurant");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { fileUrl, removeUploadedFile } = require("../utils/upload");
const { ensureSafetyRecord, purgeRestaurantData } = require("../services/restaurantService");
const { notifyAdmins } = require("../services/notificationService");
const { getSettings } = require("../services/settingsService");
const {
  requireString,
  optionalString,
  optionalBoolean,
  escapeRegex,
} = require("../utils/validators");

const GATES = [
  "Main Gate",
  "North Gate",
  "South Gate",
  "Food Court",
  "Library Area",
  "Gate 1",
  "Gate 2",
  "Gate 3",
];

/* Fields an admin verified at approval time. Changing any of them on an
   approved outlet sends it back for re-review. */
const IDENTITY_FIELDS = {
  restaurant_name: "outlet name",
  trade_license: "trade licence",
  location_gate: "location gate",
};

/* Owner contact data is private: the public sees only the owner's name. */
const OWNER_PUBLIC_FIELDS = "full_name";
const OWNER_PRIVATE_FIELDS = "full_name email phone staff_id";

/* Admin-internal fields that never leave the staff/owner views. */
const INTERNAL_FIELDS = ["approval_note", "reviewed_by", "safety_override", "resubmission_reason"];
const SAFETY_FIELDS = ["safety_status", "hygiene_score", "last_inspected"];

function assertObjectId(id, label = "Identifier") {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest(`Invalid ${label}.`);
  return id;
}

const isStaff = (user) => ["admin", "monitoring"].includes(user?.role);
const ownsRestaurant = (user, restaurant) =>
  Boolean(user) && String(restaurant.owner_id?._id || restaurant.owner_id) === String(user._id);

/**
 * Whether the safety board is visible to this caller. Signed-in users always
 * see grades; anonymous visitors only while the admin keeps the board public.
 */
async function canSeeSafety(user) {
  if (user) return true;
  const { public_safety_board: publicBoard } = await getSettings();
  return publicBoard;
}

/** Strips admin-internal fields (and, if hidden, the safety grade) from a public view. */
function toPublicRestaurant(restaurant, { showSafety }) {
  const plain = typeof restaurant.toJSON === "function" ? restaurant.toJSON() : { ...restaurant };
  INTERNAL_FIELDS.forEach((field) => delete plain[field]);
  if (!showSafety) SAFETY_FIELDS.forEach((field) => delete plain[field]);
  return plain;
}

/** Loads the restaurant an owner is allowed to manage, or throws. */
async function findOwnedRestaurant(user, restaurantId) {
  assertObjectId(restaurantId, "restaurant id");
  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");
  if (user.role !== "admin" && String(restaurant.owner_id) !== String(user._id)) {
    throw ApiError.forbidden("You can only manage your own restaurant.");
  }
  return restaurant;
}

/**
 * Sends an owner-edited outlet back to the approval queue (or straight back to
 * approved while the admin has auto-approval switched on) and alerts admins.
 * Returns the human-readable outcome for the API response.
 */
async function sendBackForReview(restaurant, reason) {
  const { auto_approve_restaurants: autoApprove } = await getSettings();

  restaurant.resubmitted_at = new Date();
  restaurant.resubmission_count = (restaurant.resubmission_count || 0) + 1;
  restaurant.resubmission_reason = reason;

  if (autoApprove) {
    restaurant.approval_status = "approved";
    restaurant.approval_note = "Auto-approved: registration review is switched off by the administrator.";
    restaurant.reviewed_by = undefined;
    restaurant.reviewed_at = new Date();
    return "Changes saved and approved automatically.";
  }

  restaurant.approval_status = "pending";
  return "Changes saved. The outlet is back in the admin approval queue and hidden from students until it is re-approved.";
}

async function alertAdminsOfResubmission(restaurant) {
  if (restaurant.approval_status !== "pending") return;
  await notifyAdmins({
    type: "approval",
    title: `${restaurant.restaurant_name} needs review`,
    body: restaurant.resubmission_reason,
    link: "/admin/approvals",
    restaurantId: restaurant._id,
  });
}

/**
 * GET /api/restaurants
 * Anonymous visitors and students see approved outlets only; owners see their
 * own; authority staff see everything and may filter by approval status.
 */
const listRestaurants = asyncHandler(async (req, res) => {
  const {
    search,
    gate,
    safety_status,
    approval_status,
    owner_id,
    sort,
    page = 1,
    limit = 50,
  } = req.query;

  const role = req.user?.role;
  const showSafety = await canSeeSafety(req.user);
  const filter = {};

  if (!role || role === "student") {
    filter.approval_status = "approved";
  } else if (role === "owner") {
    filter.owner_id = req.user._id;
  } else {
    if (approval_status) filter.approval_status = approval_status;
    if (owner_id) filter.owner_id = assertObjectId(owner_id, "owner id");
  }

  // A hidden safety board must not be inferable through filters or sorting.
  if (safety_status && showSafety) filter.safety_status = safety_status;
  if (gate) filter.location_gate = gate;
  if (search) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), "i");
    filter.$or = [{ restaurant_name: pattern }, { location_gate: pattern }, { address: pattern }];
  }

  const sortMap = {
    rating: { rating_average: -1, rating_count: -1 },
    hygiene: { hygiene_score: -1 },
    newest: { createdAt: -1 },
    name: { restaurant_name: 1 },
  };
  const sortKey = sort === "hygiene" && !showSafety ? "rating" : sort;
  const sortBy = sortMap[sortKey] || sortMap.rating;

  const pageNumber = Math.max(Number(page) || 1, 1);
  const perPage = Math.min(Math.max(Number(limit) || 50, 1), 100);

  // Owners only ever list their own outlets, and staff are trusted, so both
  // get contact details. Everyone else gets the owner's name only.
  const privileged = role === "owner" || isStaff(req.user);

  const [items, total] = await Promise.all([
    Restaurant.find(filter)
      .populate("owner_id", privileged ? OWNER_PRIVATE_FIELDS : OWNER_PUBLIC_FIELDS)
      .sort(sortBy)
      .skip((pageNumber - 1) * perPage)
      .limit(perPage),
    Restaurant.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      restaurants: privileged ? items : items.map((item) => toPublicRestaurant(item, { showSafety })),
      pagination: { page: pageNumber, limit: perPage, total, pages: Math.ceil(total / perPage) },
    },
  });
});

/** GET /api/restaurants/gates - helper for filter dropdowns */
const listGates = asyncHandler(async (req, res) => {
  const used = await Restaurant.distinct("location_gate", { approval_status: "approved" });
  res.json({ success: true, data: { gates: [...new Set([...used, ...GATES])].sort() } });
});

/** GET /api/restaurants/:id */
const getRestaurant = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "restaurant id");
  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  const privileged = isStaff(req.user);
  const isOwner = ownsRestaurant(req.user, restaurant);
  if (restaurant.approval_status !== "approved" && !privileged && !isOwner) {
    throw ApiError.forbidden("This restaurant is not published yet.");
  }

  await restaurant.populate(
    "owner_id",
    privileged || isOwner ? OWNER_PRIVATE_FIELDS : OWNER_PUBLIC_FIELDS,
  );

  // Real profile-view analytics: counted once per non-owner read so the owner
  // dashboard never shows a fabricated number.
  if (!privileged && !isOwner) {
    await Restaurant.updateOne({ _id: restaurant._id }, { $inc: { view_count: 1 } });
    restaurant.view_count += 1;
  }

  const showSafety = await canSeeSafety(req.user);

  const [menu, reviews, offers, inspections, safety] = await Promise.all([
    MenuItem.find({ restaurant_id: restaurant._id }).sort({ category: 1, food_name: 1 }),
    Review.find({ restaurant_id: restaurant._id, moderation_status: "visible" })
      .populate("student_id", "full_name department student_id")
      .sort({ createdAt: -1 })
      .limit(20),
    Offer.find({
      restaurant_id: restaurant._id,
      is_active: true,
      valid_until: { $gte: new Date() },
    }).sort({ valid_until: 1 }),
    showSafety
      ? Inspection.find({ restaurant_id: restaurant._id })
          .populate("officer_id", "full_name staff_id")
          .sort({ inspected_at: -1 })
          .limit(10)
      : [],
    showSafety ? FoodSafetyRecord.findOne({ restaurant_id: restaurant._id }) : null,
  ]);

  res.json({
    success: true,
    data: {
      restaurant: privileged || isOwner ? restaurant : toPublicRestaurant(restaurant, { showSafety }),
      menu,
      reviews,
      offers,
      inspections,
      safety,
    },
  });
});

/**
 * POST /api/restaurants
 * Owners register an outlet; it stays pending until an admin approves it,
 * unless the admin has switched on auto-approval.
 */
const createRestaurant = asyncHandler(async (req, res) => {
  const ownerId = req.user.role === "admin" && req.body.owner_id ? req.body.owner_id : req.user._id;
  assertObjectId(ownerId, "owner id");

  if (String(ownerId) !== String(req.user._id)) {
    const owner = await User.findById(ownerId).select("role");
    if (!owner || owner.role !== "owner") {
      throw ApiError.badRequest("Outlets can only be assigned to a restaurant owner account.");
    }
  }

  const { auto_approve_restaurants: autoApprove } = await getSettings();

  const restaurant = await Restaurant.create({
    owner_id: ownerId,
    restaurant_name: requireString(req.body.restaurant_name, "Restaurant name", { min: 3, max: 80 }),
    description: optionalString(req.body.description, "Description", { max: 600 }) || "",
    trade_license: requireString(req.body.trade_license, "Trade license", { max: 80 }),
    location_gate: requireString(req.body.location_gate, "Location gate", { max: 80 }),
    address: optionalString(req.body.address, "Address", { max: 200 }) || "",
    contact_phone: optionalString(req.body.contact_phone, "Contact phone", { max: 30 }),
    opening_hours: optionalString(req.body.opening_hours, "Opening hours", { max: 80 }) || "",
    map_coordinates: optionalString(req.body.map_coordinates, "Map coordinates", { max: 60 }),
    photo_url: fileUrl(req.file),
    approval_status: autoApprove ? "approved" : "pending",
    approval_note: autoApprove
      ? "Auto-approved: registration review is switched off by the administrator."
      : undefined,
    reviewed_at: autoApprove ? new Date() : undefined,
    safety_status: "Under Observation",
    hygiene_score: 70,
  });

  await ensureSafetyRecord(restaurant);

  if (!autoApprove) {
    await notifyAdmins({
      type: "approval",
      title: `New outlet registration: ${restaurant.restaurant_name}`,
      body: `${restaurant.location_gate} • trade licence ${restaurant.trade_license}`,
      link: "/admin/approvals",
      restaurantId: restaurant._id,
    });
  }

  res.status(201).json({
    success: true,
    message: autoApprove
      ? "Restaurant registered and approved automatically."
      : "Restaurant submitted for admin approval.",
    data: { restaurant },
  });
});

/**
 * PATCH /api/restaurants/:id
 * Owner profile edits. Owners can never self-approve: editing a rejected outlet
 * resubmits it, and changing an approved outlet's identity fields (name, trade
 * licence, gate) sends it back to pending for admin re-review.
 */
const updateRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.id);
  const before = Object.fromEntries(
    Object.keys(IDENTITY_FIELDS).map((field) => [field, restaurant[field] ?? ""]),
  );

  if (req.body.restaurant_name !== undefined) {
    restaurant.restaurant_name = requireString(req.body.restaurant_name, "Restaurant name", {
      min: 3,
      max: 80,
    });
  }
  if (req.body.trade_license !== undefined) {
    restaurant.trade_license = requireString(req.body.trade_license, "Trade license", { max: 80 });
  }
  if (req.body.location_gate !== undefined) {
    restaurant.location_gate = requireString(req.body.location_gate, "Location gate", { max: 80 });
  }

  const optionalFields = {
    description: 600,
    address: 200,
    contact_phone: 30,
    opening_hours: 80,
  };
  Object.entries(optionalFields).forEach(([field, max]) => {
    if (req.body[field] !== undefined) {
      restaurant[field] = optionalString(req.body[field], field, { max }) || "";
    }
  });
  // An empty pin would break the map embed, so blank input keeps the old one.
  if (req.body.map_coordinates !== undefined) {
    const coordinates = optionalString(req.body.map_coordinates, "Map coordinates", { max: 60 });
    if (coordinates) restaurant.map_coordinates = coordinates;
  }

  let replacedPhoto;
  if (req.file) {
    replacedPhoto = restaurant.photo_url;
    restaurant.photo_url = fileUrl(req.file);
  }

  const changed = Object.keys(IDENTITY_FIELDS).filter(
    (field) => String(before[field]) !== String(restaurant[field] ?? ""),
  );

  let message = "Restaurant updated.";
  const ownerEdit = req.user.role !== "admin";
  if (ownerEdit && restaurant.approval_status === "rejected") {
    message = await sendBackForReview(restaurant, "Corrected and resubmitted by the owner after rejection.");
  } else if (ownerEdit && restaurant.approval_status === "approved" && changed.length) {
    message = await sendBackForReview(
      restaurant,
      `Re-review required: the owner changed the ${changed.map((field) => IDENTITY_FIELDS[field]).join(", ")}.`,
    );
  }

  await restaurant.save();
  if (replacedPhoto) removeUploadedFile(replacedPhoto);
  await alertAdminsOfResubmission(restaurant);

  res.json({ success: true, message, data: { restaurant } });
});

/**
 * PATCH /api/restaurants/:id/media/:slot
 * Replaces or removes the Facebook-style cover photo / profile picture.
 * Field name drives which slot is written; remove=true clears it.
 */
/**
 * Parses a CSS object-position of two percentages ("50% 30%"), each clamped
 * to 0–100 and rounded to one decimal. Anything else is rejected, so the
 * stored value is always safe to put in a style attribute.
 */
function parseCoverPosition(value) {
  const match = /^\s*(-?\d{1,3}(?:\.\d+)?)%\s+(-?\d{1,3}(?:\.\d+)?)%\s*$/.exec(String(value ?? ""));
  if (!match) {
    throw ApiError.badRequest('Cover position must look like "50% 30%" (horizontal and vertical percentages).');
  }
  const clamp = (number) => Math.round(Math.min(100, Math.max(0, Number(number))) * 10) / 10;
  return `${clamp(match[1])}% ${clamp(match[2])}%`;
}

/**
 * PATCH /api/restaurants/:id/cover-position
 * Saves the cover photo framing. A presentation field: approval is untouched.
 */
const updateCoverPosition = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.id);
  if (!restaurant.cover_photo_url) {
    throw ApiError.badRequest("Upload a cover photo before repositioning it.");
  }

  const position = parseCoverPosition(req.body?.cover_position);
  // updateOne touches only this field, so no other validation or approval logic runs.
  await Restaurant.updateOne({ _id: restaurant._id }, { $set: { cover_position: position } });
  restaurant.cover_position = position;

  res.json({
    success: true,
    message: "Cover position saved.",
    data: { restaurant },
  });
});

const updateProfileMedia = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.id);

  const slot = req.params.slot;
  const fieldMap = { cover: "cover_photo_url", profile: "profile_photo_url" };
  const field = fieldMap[slot];
  if (!field) throw ApiError.badRequest("Unknown media slot. Use 'cover' or 'profile'.");

  // JSON clients send a real boolean; multipart forms send the string "true".
  const removeRequested = optionalBoolean(req.body?.remove, false);

  const previous = restaurant[field];
  if (req.file) {
    restaurant[field] = fileUrl(req.file);
  } else if (removeRequested) {
    restaurant[field] = undefined;
  } else {
    throw ApiError.badRequest("Attach an image, or send remove=true to clear the current one.");
  }

  // A new or removed cover starts centred again; the old framing belonged to the old image.
  if (slot === "cover") restaurant.cover_position = DEFAULT_COVER_POSITION;

  await restaurant.save();
  if (previous) removeUploadedFile(previous);

  const label = slot === "cover" ? "Cover photo" : "Profile picture";
  res.json({
    success: true,
    message: req.file ? `${label} updated.` : `${label} removed.`,
    data: { restaurant },
  });
});

/** DELETE /api/restaurants/:id (owner or admin) with dependants cleaned up. */
const deleteRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.id);

  await purgeRestaurantData(restaurant);
  await restaurant.deleteOne();

  res.json({ success: true, message: "Restaurant removed." });
});

/** PATCH /api/restaurants/:id/location - owner updates the map pin. */
const updateLocation = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.id);
  const previousGate = restaurant.location_gate;

  restaurant.map_coordinates = requireString(req.body.map_coordinates, "Map coordinates", { max: 60 });
  if (req.body.location_gate !== undefined) {
    restaurant.location_gate = requireString(req.body.location_gate, "Location gate", { max: 80 });
  }

  // The gate is an approved identity field, so moving gates needs re-review.
  let message = "Map location updated.";
  if (
    req.user.role !== "admin" &&
    restaurant.approval_status === "approved" &&
    restaurant.location_gate !== previousGate
  ) {
    message = await sendBackForReview(
      restaurant,
      `Re-review required: the owner moved the outlet from ${previousGate} to ${restaurant.location_gate}.`,
    );
  }

  await restaurant.save();
  await alertAdminsOfResubmission(restaurant);
  res.json({ success: true, message, data: { restaurant } });
});

/** GET /api/restaurants/:id/safety - public safety history for one outlet. */
const getSafetyHistory = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "restaurant id");
  const restaurant = await Restaurant.findById(req.params.id).select(
    "restaurant_name safety_status hygiene_score last_inspected location_gate owner_id approval_status",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  if (!(await canSeeSafety(req.user))) {
    throw ApiError.unauthorized("Sign in to view food safety records.");
  }
  if (
    restaurant.approval_status !== "approved" &&
    !isStaff(req.user) &&
    !ownsRestaurant(req.user, restaurant)
  ) {
    throw ApiError.forbidden("This restaurant is not published yet.");
  }

  const [inspections, safety, openComplaints] = await Promise.all([
    Inspection.find({ restaurant_id: restaurant._id })
      .populate("officer_id", "full_name staff_id")
      .sort({ inspected_at: -1 })
      .limit(20),
    FoodSafetyRecord.findOne({ restaurant_id: restaurant._id }),
    Complaint.countDocuments({
      restaurant_id: restaurant._id,
      status: { $in: ["Pending Verification", "Under Inspection"] },
    }),
  ]);

  const { owner_id: _ownerId, ...publicRestaurant } = restaurant.toJSON();

  res.json({
    success: true,
    data: { restaurant: publicRestaurant, inspections, safety, open_complaints: openComplaints },
  });
});

module.exports = {
  listRestaurants,
  listGates,
  getRestaurant,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  updateLocation,
  updateProfileMedia,
  updateCoverPosition,
  parseCoverPosition,
  getSafetyHistory,
  findOwnedRestaurant,
  assertObjectId,
  canSeeSafety,
  isStaff,
  ownsRestaurant,
  GATES,
};
