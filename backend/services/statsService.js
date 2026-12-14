const {
  Restaurant,
  Inspection,
  Complaint,
  Review,
  User,
  FoodSafetyRecord,
  Evidence,
  Post,
} = require("../models");

/** Aggregates the KPI banner shown on the admin dashboard. */
async function buildAdminStats() {
  const [
    totalRestaurants,
    approvedRestaurants,
    pendingRestaurants,
    rejectedRestaurants,
    safeRestaurants,
    observedRestaurants,
    suspendedRestaurants,
    totalStudents,
    totalOwners,
    totalOfficers,
    totalAdmins,
    suspendedUsers,
    totalComplaints,
    openComplaints,
    resolvedComplaints,
    dismissedComplaints,
    totalReviews,
    totalInspections,
  ] = await Promise.all([
    Restaurant.countDocuments(),
    Restaurant.countDocuments({ approval_status: "approved" }),
    Restaurant.countDocuments({ approval_status: "pending" }),
    Restaurant.countDocuments({ approval_status: "rejected" }),
    Restaurant.countDocuments({ approval_status: "approved", safety_status: "Grade A: Safe" }),
    Restaurant.countDocuments({ approval_status: "approved", safety_status: "Under Observation" }),
    Restaurant.countDocuments({ safety_status: "Suspended" }),
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "owner" }),
    User.countDocuments({ role: "monitoring" }),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ account_status: "suspended" }),
    Complaint.countDocuments(),
    Complaint.countDocuments({ status: { $in: ["Pending Verification", "Under Inspection"] } }),
    Complaint.countDocuments({ status: "Resolved" }),
    Complaint.countDocuments({ status: "Dismissed" }),
    Review.countDocuments(),
    Inspection.countDocuments(),
  ]);

  return {
    restaurants: {
      total: totalRestaurants,
      approved: approvedRestaurants,
      pending: pendingRestaurants,
      rejected: rejectedRestaurants,
      grade_a: safeRestaurants,
      under_observation: observedRestaurants,
      suspended: suspendedRestaurants,
    },
    users: {
      students: totalStudents,
      owners: totalOwners,
      monitoring: totalOfficers,
      admins: totalAdmins,
      suspended: suspendedUsers,
      total: totalStudents + totalOwners + totalOfficers + totalAdmins,
    },
    complaints: {
      total: totalComplaints,
      open: openComplaints,
      resolved: resolvedComplaints,
      dismissed: dismissedComplaints,
    },
    reviews: { total: totalReviews },
    inspections: { total: totalInspections },
  };
}

/** Queue + workload summary for the monitoring dashboard. */
async function buildMonitoringStats(officerId) {
  const [
    pendingComplaints,
    underInspection,
    resolvedComplaints,
    dismissedComplaints,
    myInspections,
    totalInspections,
    observedRestaurants,
    suspendedRestaurants,
    safeRestaurants,
    submittedEvidence,
  ] = await Promise.all([
    Complaint.countDocuments({ status: "Pending Verification" }),
    Complaint.countDocuments({ status: "Under Inspection" }),
    Complaint.countDocuments({ status: "Resolved" }),
    Complaint.countDocuments({ status: "Dismissed" }),
    Inspection.countDocuments({ officer_id: officerId }),
    Inspection.countDocuments(),
    Restaurant.countDocuments({ approval_status: "approved", safety_status: "Under Observation" }),
    Restaurant.countDocuments({ safety_status: "Suspended" }),
    Restaurant.countDocuments({ approval_status: "approved", safety_status: "Grade A: Safe" }),
    Evidence.countDocuments({ status: "Submitted" }),
  ]);

  return {
    complaints: {
      pending: pendingComplaints,
      under_inspection: underInspection,
      resolved: resolvedComplaints,
      dismissed: dismissedComplaints,
    },
    inspections: { mine: myInspections, total: totalInspections },
    restaurants: {
      grade_a: safeRestaurants,
      under_observation: observedRestaurants,
      suspended: suspendedRestaurants,
    },
    evidence: { awaiting_verification: submittedEvidence },
  };
}

/** Aggregate report data used by the admin reports panel. */
async function buildAdminReport() {
  const [gradeBreakdown, topComplained, topRated, gateBreakdown, recentInspections] =
    await Promise.all([
      Restaurant.aggregate([
        { $group: { _id: "$safety_status", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Restaurant.find({ complaint_count: { $gt: 0 } })
        .sort({ complaint_count: -1 })
        .limit(5)
        .select("restaurant_name complaint_count safety_status hygiene_score location_gate"),
      Restaurant.find({ approval_status: "approved", rating_count: { $gt: 0 } })
        .sort({ rating_average: -1 })
        .limit(5)
        .select("restaurant_name rating_average rating_count hygiene_score safety_status"),
      Restaurant.aggregate([
        { $match: { approval_status: "approved" } },
        { $group: { _id: "$location_gate", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Inspection.find()
        .sort({ inspected_at: -1 })
        .limit(10)
        .populate("restaurant_id", "restaurant_name location_gate")
        .populate("officer_id", "full_name staff_id")
        .select("total_score decision_status inspected_at remarks restaurant_id officer_id"),
    ]);

  return {
    safety_breakdown: gradeBreakdown.map((row) => ({ safety_status: row._id, count: row.count })),
    most_complained: topComplained,
    top_rated: topRated,
    gate_breakdown: gateBreakdown.map((row) => ({ location_gate: row._id, count: row.count })),
    recent_inspections: recentInspections,
  };
}

/** Owner dashboard KPIs for a single restaurant. */
async function buildOwnerStats(restaurantIds) {
  const ids = restaurantIds;
  const { MenuItem, Offer, Supplier } = require("../models");

  const [
    menus,
    reviews,
    complaints,
    pendingComplaints,
    offers,
    suppliers,
    inspections,
    safetyRecords,
    posts,
    views,
    ratingAgg,
  ] = await Promise.all([
    MenuItem.countDocuments({ restaurant_id: { $in: ids } }),
    Review.countDocuments({ restaurant_id: { $in: ids } }),
    Complaint.countDocuments({ restaurant_id: { $in: ids } }),
    Complaint.countDocuments({
      restaurant_id: { $in: ids },
      status: { $in: ["Pending Verification", "Under Inspection"] },
    }),
    Offer.countDocuments({ restaurant_id: { $in: ids }, is_active: true }),
    Supplier.countDocuments({ restaurant_id: { $in: ids } }),
    Inspection.countDocuments({ restaurant_id: { $in: ids } }),
    FoodSafetyRecord.find({ restaurant_id: { $in: ids } }).select(
      "hygiene_score safety_status open_complaints",
    ),
    Post.countDocuments({ restaurant_id: { $in: ids } }),
    Restaurant.aggregate([
      { $match: { _id: { $in: ids } } },
      { $group: { _id: null, total: { $sum: "$view_count" } } },
    ]),
    Review.aggregate([
      { $match: { restaurant_id: { $in: ids }, moderation_status: "visible" } },
      { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]),
  ]);

  return {
    menu_items: menus,
    reviews,
    complaints: { total: complaints, open: pendingComplaints },
    active_offers: offers,
    suppliers,
    inspections,
    safety: safetyRecords,
    posts,
    profile_views: views[0]?.total || 0,
    rating_average: ratingAgg[0] ? Number(ratingAgg[0].average.toFixed(1)) : 0,
    rating_count: ratingAgg[0]?.count || 0,
  };
}

module.exports = { buildAdminStats, buildMonitoringStats, buildAdminReport, buildOwnerStats };
