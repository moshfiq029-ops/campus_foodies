const { Complaint, Restaurant, Review, Inspection, Offer } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { buildMonitoringStats, buildOwnerStats } = require("../services/statsService");
const { getSettings } = require("../services/settingsService");
const { round1 } = require("../utils/codes");
const { forOwner } = require("./complaintController");

/** GET /api/dashboard/monitoring */
const monitoringDashboard = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildMonitoringStats(req.user._id) });
});

/** GET /api/dashboard/owner */
const ownerDashboard = asyncHandler(async (req, res) => {
  const restaurants = await Restaurant.find({ owner_id: req.user._id }).sort({ createdAt: -1 });
  const ids = restaurants.map((item) => item._id);
  const stats = ids.length ? await buildOwnerStats(ids) : null;

  const [recentComplaints, inspections, offers] = await Promise.all([
    ids.length
      ? Complaint.find({ restaurant_id: { $in: ids } })
          .populate("restaurant_id", "restaurant_name")
          .sort({ createdAt: -1 })
          .limit(10)
      : [],
    ids.length
      ? Inspection.find({ restaurant_id: { $in: ids } })
          .populate("restaurant_id", "restaurant_name")
          .populate("officer_id", "full_name staff_id")
          .sort({ inspected_at: -1 })
          .limit(10)
      : [],
    Offer.find({ restaurant_id: { $in: ids }, is_active: true })
      .populate("restaurant_id", "restaurant_name")
      .sort({ valid_until: 1 }),
  ]);

  res.json({
    success: true,
    data: {
      restaurants,
      stats,
      // Owners never see who complained (see complaintController.forOwner).
      recent_complaints: recentComplaints.map(forOwner),
      inspections,
      offers,
    },
  });
});

/** GET /api/dashboard/student */
const studentDashboard = asyncHandler(async (req, res) => {
  const [restaurants, myComplaints, myReviews, stats] = await Promise.all([
    Restaurant.find({ approval_status: "approved" })
      .sort({ rating_average: -1, hygiene_score: -1 })
      .limit(30),
    Complaint.find({ student_id: req.user._id })
      .populate("restaurant_id", "restaurant_name location_gate safety_status")
      .sort({ createdAt: -1 })
      .limit(10),
    Review.find({ student_id: req.user._id })
      .populate("restaurant_id", "restaurant_name")
      .sort({ createdAt: -1 })
      .limit(10),
    Complaint.aggregate([
      { $match: { student_id: req.user._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const byStatus = {
    "Pending Verification": 0,
    "Under Inspection": 0,
    Resolved: 0,
    Dismissed: 0,
  };
  stats.forEach((row) => {
    byStatus[row._id] = row.count;
  });

  const ratedAverage = myReviews.length
    ? round1(myReviews.reduce((sum, item) => sum + item.rating, 0) / myReviews.length)
    : 0;

  res.json({
    success: true,
    data: {
      restaurants,
      my_complaints: myComplaints,
      my_reviews: myReviews,
      complaint_status: byStatus,
      my_rating_average: ratedAverage,
    },
  });
});

/** GET /api/dashboard/public - landing page numbers, no auth required. */
const publicDashboard = asyncHandler(async (req, res) => {
  const { public_safety_board: publicBoard } = await getSettings();
  const safetyFields = publicBoard ? " safety_status hygiene_score" : "";

  const [approved, safe, observed, suspended, complaintsResolved, totalComplaints, topRated] =
    await Promise.all([
      Restaurant.countDocuments({ approval_status: "approved" }),
      Restaurant.countDocuments({ approval_status: "approved", safety_status: "Grade A: Safe" }),
      Restaurant.countDocuments({ approval_status: "approved", safety_status: "Under Observation" }),
      // Same population as the other counters: only published outlets.
      Restaurant.countDocuments({ approval_status: "approved", safety_status: "Suspended" }),
      Complaint.countDocuments({ status: "Resolved" }),
      Complaint.countDocuments(),
      Restaurant.find({ approval_status: "approved" })
        .sort({ rating_average: -1, hygiene_score: -1 })
        .limit(6)
        .select(
          `restaurant_name location_gate rating_average rating_count photo_url cover_photo_url profile_photo_url${safetyFields}`,
        ),
    ]);

  // With the safety board private, the landing page shows only the outlet count.
  res.json({
    success: true,
    data: {
      safety_board_public: publicBoard,
      restaurants: publicBoard
        ? { approved, safe, observed, suspended }
        : { approved, safe: null, observed: null, suspended: null },
      complaints: { total: totalComplaints, resolved: complaintsResolved },
      top_rated: topRated,
    },
  });
});

module.exports = { monitoringDashboard, ownerDashboard, studentDashboard, publicDashboard };