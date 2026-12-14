const {
  Complaint,
  Restaurant,
  Evidence,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUS,
} = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { generateTicketCode } = require("../utils/codes");
const { fileUrl } = require("../utils/upload");
const { refreshComplaintCount } = require("../services/restaurantService");
const { notifyOwner, notifyUser } = require("../services/notificationService");
const { getSettings } = require("../services/settingsService");
const { requireString, optionalString, requireEnum, escapeRegex } = require("../utils/validators");
const { assertObjectId } = require("./restaurantController");

const OPEN_STATUSES = ["Pending Verification", "Under Inspection"];

/* Complainant identity is visible to the student themselves and to the
   monitoring team / admins. Restaurant owners only ever see the grievance. */
const STUDENT_FIELDS_FOR_STAFF = "full_name email student_id department phone";

/**
 * Owner-safe view of a complaint: the complainant reference is removed so an
 * owner cannot identify (or retaliate against) the student who reported them.
 */
function forOwner(complaint) {
  const plain = typeof complaint.toJSON === "function" ? complaint.toJSON() : { ...complaint };
  delete plain.student_id;
  plain.complainant_hidden = true;
  return plain;
}

/** Tells the student their ticket moved, so they never have to poll for it. */
async function notifyComplainant(complaint, restaurantName) {
  const studentId = complaint.student_id?._id || complaint.student_id;
  if (!studentId) return;
  const note = complaint.authority_note ? ` Officer note: ${complaint.authority_note}` : "";
  await notifyUser({
    userId: studentId,
    type: "complaint",
    title: `Ticket ${complaint.ticket_code} is now "${complaint.status}"`,
    body: `${restaurantName ? `${restaurantName}: ` : ""}your ${complaint.issue_category.toLowerCase()} report was updated.${note}`.slice(0, 600),
    link: "/student/complaints",
    restaurantId: complaint.restaurant_id?._id || complaint.restaurant_id,
  });
}

/**
 * POST /api/complaints
 * Students file a grievance with optional photo evidence; the ticket code is
 * generated server-side so clients can never collide or spoof it.
 */
const createComplaint = asyncHandler(async (req, res) => {
  assertObjectId(req.body.restaurant_id, "restaurant id");

  const restaurant = await Restaurant.findById(req.body.restaurant_id).select(
    "_id restaurant_name approval_status",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");
  if (restaurant.approval_status !== "approved") {
    throw ApiError.badRequest("Complaints can only be filed against approved restaurants.");
  }

  const { require_evidence_for_complaint: evidenceRequired } = await getSettings();
  if (evidenceRequired && !req.file) {
    throw ApiError.badRequest("Attach a photo of the problem. The administrator requires evidence on every complaint.");
  }

  const openCount = await Complaint.countDocuments({
    student_id: req.user._id,
    restaurant_id: restaurant._id,
    status: { $in: OPEN_STATUSES },
  });
  if (openCount >= 3) {
    throw ApiError.badRequest(
      "You already have 3 open complaints for this restaurant. Wait for the monitoring team to resolve them.",
    );
  }

  const complaint = await Complaint.create({
    ticket_code: generateTicketCode("CF"),
    student_id: req.user._id,
    restaurant_id: restaurant._id,
    issue_category: requireEnum(req.body.issue_category, "Issue category", COMPLAINT_CATEGORIES),
    details: requireString(req.body.details, "Complaint details", { min: 10, max: 1500 }),
    evidence_photo: fileUrl(req.file),
    status: "Pending Verification",
  });

  if (req.file) {
    await Evidence.create({
      complaint_id: complaint._id,
      submitted_by: req.user._id,
      file_url: fileUrl(req.file),
      file_type: "image",
      caption: `Evidence attached to ${complaint.ticket_code}`,
      status: "Submitted",
    });
  }

  await refreshComplaintCount(restaurant._id);

    await notifyOwner({
      restaurantId: restaurant._id,
      type: "complaint",
      title: `New complaint on ${restaurant.restaurant_name}`,
      body: `${complaint.issue_category} — ticket ${complaint.ticket_code}.`,
      link: "/owner/complaints",
    });

  res.status(201).json({
    success: true,
    message: `Complaint submitted. Your ticket ID is ${complaint.ticket_code}.`,
    data: { complaint: await complaint.populate("restaurant_id", "restaurant_name location_gate") },
  });
});

/** GET /api/complaints - role scoped listing with filters. */
const listComplaints = asyncHandler(async (req, res) => {
  const { status, restaurant_id, category, search, mine } = req.query;
  const filter = {};

  if (req.user.role === "student") {
    filter.student_id = req.user._id;
  } else if (req.user.role === "owner") {
    const owned = await Restaurant.find({ owner_id: req.user._id }).select("_id");
    filter.restaurant_id = { $in: owned.map((item) => item._id) };
  } else if (mine === "true") {
    filter.verified_by = req.user._id;
  }

  if (status) filter.status = status;
  if (category) filter.issue_category = category;
  if (restaurant_id) filter.restaurant_id = assertObjectId(restaurant_id, "restaurant id");
  if (search) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), "i");
    filter.$or = [{ ticket_code: pattern }, { details: pattern }];
  }

  const isOwnerView = req.user.role === "owner";
  let query = Complaint.find(filter)
    .populate("restaurant_id", "restaurant_name location_gate safety_status")
    .populate("verified_by", "full_name staff_id")
    .sort({ createdAt: -1 })
    .limit(200);
  if (!isOwnerView) query = query.populate("student_id", "full_name email student_id department");

  const complaints = await query;

  res.json({
    success: true,
    data: { complaints: isOwnerView ? complaints.map(forOwner) : complaints },
  });
});

/** GET /api/complaints/stats - counters for dashboards. */
const complaintStats = asyncHandler(async (req, res) => {
  const base = {};
  if (req.user.role === "student") base.student_id = req.user._id;
  if (req.user.role === "owner") {
    const owned = await Restaurant.find({ owner_id: req.user._id }).select("_id");
    base.restaurant_id = { $in: owned.map((item) => item._id) };
  }

  const counts = await Complaint.aggregate([
    { $match: base },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(COMPLAINT_STATUS.map((status) => [status, 0]));
  counts.forEach((row) => {
    byStatus[row._id] = row.count;
  });

  res.json({
    success: true,
    data: {
      by_status: byStatus,
      total: Object.values(byStatus).reduce((sum, value) => sum + value, 0),
    },
  });
});

/** GET /api/complaints/track/:ticketCode - public-ish ticket lookup for the owner/student. */
/** What a ticket code alone reveals: progress, never who filed it or what they wrote. */
function toPublicTicket(complaint) {
  return {
    ticket_code: complaint.ticket_code,
    status: complaint.status,
    issue_category: complaint.issue_category,
    restaurant_id: complaint.restaurant_id
      ? {
          _id: complaint.restaurant_id._id,
          restaurant_name: complaint.restaurant_id.restaurant_name,
          location_gate: complaint.restaurant_id.location_gate,
        }
      : null,
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    resolved_at: complaint.resolved_at,
    public_view: true,
  };
}

const trackComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findOne({
    ticket_code: String(req.params.ticketCode || "").toUpperCase(),
  })
    .populate("restaurant_id", "restaurant_name location_gate safety_status")
    .populate("student_id", "full_name email student_id")
    .populate("verified_by", "full_name staff_id");

  if (!complaint) throw ApiError.notFound("No complaint found with that ticket code.");

  const user = req.user;
  const isSubmitter = Boolean(user) && String(complaint.student_id?._id) === String(user._id);
  const isStaff = ["monitoring", "admin"].includes(user?.role);
  const restaurantRef = complaint.restaurant_id?._id || complaint.restaurant_id;
  const isRestaurantOwner =
    user?.role === "owner" &&
    Boolean(await Restaurant.exists({ _id: restaurantRef, owner_id: user._id }));

  // Everyone else, signed in or not, gets status only: no complainant, no
  // complaint text, no evidence and no officer notes.
  if (!isSubmitter && !isStaff && !isRestaurantOwner) {
    return res.json({ success: true, data: { complaint: toPublicTicket(complaint) } });
  }

  const ownerOnly = isRestaurantOwner && !isSubmitter && !isStaff;
  return res.json({ success: true, data: { complaint: ownerOnly ? forOwner(complaint) : complaint } });
});

/** GET /api/complaints/:id */
const getComplaint = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "complaint id");
  const complaint = await Complaint.findById(req.params.id)
    .populate("restaurant_id", "restaurant_name location_gate safety_status hygiene_score owner_id")
    .populate("student_id", STUDENT_FIELDS_FOR_STAFF)
    .populate("verified_by", "full_name staff_id role");

  if (!complaint) throw ApiError.notFound("Complaint not found.");

  const isOwner = String(complaint.student_id?._id) === String(req.user._id);
  const isStaff = ["monitoring", "admin"].includes(req.user.role);
  const ownsRestaurant =
    req.user.role === "owner" &&
    String(complaint.restaurant_id?.owner_id) === String(req.user._id);

  if (!isOwner && !isStaff && !ownsRestaurant) {
    throw ApiError.forbidden("You are not allowed to view this complaint.");
  }

  const ownerOnly = ownsRestaurant && !isOwner && !isStaff;
  const evidence = await Evidence.find({ complaint_id: complaint._id }).populate(
    "submitted_by",
    "full_name role",
  );

  if (ownerOnly) {
    // Evidence uploader names would identify the student just as well.
    const safeEvidence = evidence.map((item) => {
      const plain = item.toJSON();
      delete plain.submitted_by;
      return plain;
    });
    return res.json({ success: true, data: { complaint: forOwner(complaint), evidence: safeEvidence } });
  }

  return res.json({ success: true, data: { complaint, evidence } });
});

/**
 * PATCH /api/complaints/:id/status
 * Only monitoring/admin move a ticket forward; transitions are validated.
 */
const updateComplaintStatus = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "complaint id");

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound("Complaint not found.");

  const status = requireEnum(req.body.status, "Status", COMPLAINT_STATUS);
  const note = optionalString(req.body.authority_note, "Authority note", { max: 800 });

  if (status === complaint.status && note === undefined) {
    throw ApiError.badRequest("Complaint already has this status.");
  }

  const allowedTransitions = {
    "Pending Verification": ["Under Inspection", "Dismissed"],
    "Under Inspection": ["Resolved", "Dismissed", "Pending Verification"],
    Resolved: ["Under Inspection"],
    Dismissed: ["Pending Verification"],
  };

  const next = allowedTransitions[complaint.status] || [];
  if (status !== complaint.status && !next.includes(status)) {
    throw ApiError.badRequest(
      `Cannot move a complaint from "${complaint.status}" to "${status}".`,
    );
  }

  complaint.status = status;
  complaint.verified_by = req.user._id;
  if (note) complaint.authority_note = note;
  if (status === "Resolved") complaint.resolved_at = new Date();
  if (status !== "Resolved") complaint.resolved_at = undefined;

  const statusChanged = complaint.isModified("status");
  await complaint.save();
  await refreshComplaintCount(complaint.restaurant_id);

  const populated = await complaint.populate([
    { path: "restaurant_id", select: "restaurant_name location_gate" },
    { path: "student_id", select: "full_name email" },
  ]);
  if (statusChanged) await notifyComplainant(populated, populated.restaurant_id?.restaurant_name);

  res.json({
    success: true,
    message: `Complaint ${complaint.ticket_code} set to "${status}".`,
    data: { complaint: populated },
  });
});

/** DELETE /api/complaints/:id - students may withdraw only pending tickets. */
const deleteComplaint = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "complaint id");
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound("Complaint not found.");

  const isOwner = String(complaint.student_id) === String(req.user._id);
  if (!isOwner && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only withdraw your own complaint.");
  }
  if (isOwner && req.user.role !== "admin" && complaint.status !== "Pending Verification") {
    throw ApiError.badRequest("Only complaints still pending verification can be withdrawn.");
  }

  await Evidence.deleteMany({ complaint_id: complaint._id });
  await complaint.deleteOne();
  await refreshComplaintCount(complaint.restaurant_id);

  res.json({ success: true, message: "Complaint withdrawn." });
});

module.exports = {
  createComplaint,
  listComplaints,
  complaintStats,
  trackComplaint,
  getComplaint,
  updateComplaintStatus,
  deleteComplaint,
  OPEN_STATUSES,
  forOwner,
  notifyComplainant,
};