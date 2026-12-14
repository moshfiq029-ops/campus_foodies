const {
  Inspection,
  Restaurant,
  Complaint,
  FoodSafetyRecord,
  INSPECTION_TYPES,
} = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { fileUrl } = require("../utils/upload");
const { syncSafetyRecord, refreshComplaintCount } = require("../services/restaurantService");
const { notifyOwner } = require("../services/notificationService");
const { notifyComplainant, OPEN_STATUSES } = require("./complaintController");
const { gradeFromScore, requireNumber, requireString, optionalString, requireEnum } = require("../utils/validators");
const { assertObjectId, findOwnedRestaurant } = require("./restaurantController");

/**
 * POST /api/inspections
 * Field inspection: kitchen (0-50) + storage (0-50) = hygiene score (0-100).
 * The resulting grade is written back to the restaurant + safety record. A
 * linked complaint is resolved automatically only while it is still open: a
 * ticket already Resolved or Dismissed keeps its outcome.
 */
const createInspection = asyncHandler(async (req, res) => {
  assertObjectId(req.body.restaurant_id, "restaurant id");

  const restaurant = await Restaurant.findById(req.body.restaurant_id);
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");
  if (restaurant.approval_status !== "approved") {
    throw ApiError.badRequest("Only approved restaurants can be inspected.");
  }

  const kitchenScore = requireNumber(req.body.kitchen_score, "Kitchen score", { min: 0, max: 50 });
  const storageScore = requireNumber(req.body.storage_score, "Storage score", { min: 0, max: 50 });
  const totalScore = kitchenScore + storageScore;

  let complaint;
  if (req.body.complaint_id) {
    assertObjectId(req.body.complaint_id, "complaint id");
    complaint = await Complaint.findById(req.body.complaint_id);
    if (!complaint) throw ApiError.notFound("Linked complaint not found.");
    if (String(complaint.restaurant_id) !== String(restaurant._id)) {
      throw ApiError.badRequest("The linked complaint does not belong to this restaurant.");
    }
  }

  const inspection = await Inspection.create({
    restaurant_id: restaurant._id,
    officer_id: req.user._id,
    complaint_id: complaint?._id,
    inspection_type: req.body.inspection_type
      ? requireEnum(req.body.inspection_type, "Inspection type", INSPECTION_TYPES)
      : complaint
        ? "Complaint Follow-up"
        : "Routine",
    kitchen_score: kitchenScore,
    storage_score: storageScore,
    total_score: totalScore,
    decision_status: gradeFromScore(totalScore, req.body.decision_status),
    remarks: requireString(req.body.remarks, "Inspection remarks", { min: 10, max: 1500 }),
    evidence_photo: fileUrl(req.file),
    inspected_at: new Date(),
  });

  await syncSafetyRecord(restaurant._id, inspection);

  await notifyOwner({
    restaurantId: restaurant._id,
    type: "inspection",
    title: `Inspection result: ${inspection.decision_status}`,
    body: `${restaurant.restaurant_name} scored ${totalScore}/100. ${inspection.remarks.slice(0, 160)}`,
    link: "/owner/safety",
  });

  const resolvesComplaint = Boolean(complaint) && OPEN_STATUSES.includes(complaint.status);
  if (resolvesComplaint) {
    complaint.status = "Resolved";
    complaint.verified_by = req.user._id;
    complaint.authority_note = optionalString(req.body.authority_note, "Authority note", { max: 800 })
      || `Resolved after field inspection (score ${totalScore}/100).`;
    complaint.resolved_at = new Date();
    await complaint.save();
    await refreshComplaintCount(restaurant._id);
    await notifyComplainant(complaint, restaurant.restaurant_name);
  }

  const complaintNote = !complaint
    ? ""
    : resolvesComplaint
      ? ` Ticket ${complaint.ticket_code} was resolved.`
      : ` Ticket ${complaint.ticket_code} was already "${complaint.status}" and was left unchanged.`;

  res.status(201).json({
    success: true,
    message: `Inspection recorded. ${restaurant.restaurant_name} is now "${inspection.decision_status}" (${totalScore}/100).${complaintNote}`,
    data: { inspection },
  });
});

/** GET /api/inspections - monitoring/admin history with filters. */
const listInspections = asyncHandler(async (req, res) => {
  const { restaurant_id, officer_id, decision, mine } = req.query;
  const filter = {};

  if (restaurant_id) filter.restaurant_id = assertObjectId(restaurant_id, "restaurant id");
  if (officer_id) filter.officer_id = assertObjectId(officer_id, "officer id");
  if (decision) filter.decision_status = decision;
  if (mine === "true") filter.officer_id = req.user._id;

  // Owners only see inspections of their own outlets.
  if (req.user.role === "owner") {
    const owned = await Restaurant.find({ owner_id: req.user._id }).select("_id");
    filter.restaurant_id = { $in: owned.map((item) => item._id) };
  }

  const inspections = await Inspection.find(filter)
    .populate("restaurant_id", "restaurant_name location_gate safety_status hygiene_score")
    .populate("officer_id", "full_name staff_id")
    .populate("complaint_id", "ticket_code status")
    .sort({ inspected_at: -1 })
    .limit(200);

  res.json({ success: true, data: { inspections } });
});

/** GET /api/inspections/:id */
const getInspection = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "inspection id");
  const inspection = await Inspection.findById(req.params.id)
    .populate("restaurant_id", "restaurant_name location_gate owner_id safety_status hygiene_score")
    .populate("officer_id", "full_name staff_id role")
    .populate("complaint_id", "ticket_code status issue_category");

  if (!inspection) throw ApiError.notFound("Inspection not found.");

  const isOwner = String(inspection.restaurant_id?.owner_id) === String(req.user._id);
  const isStaff = ["monitoring", "admin"].includes(req.user.role);
  const isOfficer = String(inspection.officer_id?._id) === String(req.user._id);

  if (!isOwner && !isStaff && !isOfficer) {
    throw ApiError.forbidden("You are not allowed to view this inspection.");
  }

  res.json({ success: true, data: { inspection } });
});

/**
 * GET /api/restaurants/:restaurantId/safety-records
 * Safety record + the inspector's recommendation history.
 */
const getRestaurantSafetyRecord = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");
  // Monitoring/admin see every outlet's record; owners only their own.
  if (req.user.role === "owner") await findOwnedRestaurant(req.user, req.params.restaurantId);

  const restaurant = await Restaurant.findById(req.params.restaurantId).select(
    "restaurant_name location_gate safety_status hygiene_score last_inspected owner_id",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  const [record, inspections] = await Promise.all([
    FoodSafetyRecord.findOne({ restaurant_id: restaurant._id }),
    Inspection.find({ restaurant_id: restaurant._id })
      .populate("officer_id", "full_name staff_id")
      .sort({ inspected_at: -1 })
      .limit(30),
  ]);

  res.json({ success: true, data: { restaurant, record, inspections } });
});

module.exports = {
  createInspection,
  listInspections,
  getInspection,
  getRestaurantSafetyRecord,
};