const { Types } = require("mongoose");
const { Restaurant, Review, Complaint, FoodSafetyRecord } = require("../models");
const { round1 } = require("../utils/codes");

const OPEN_COMPLAINT_STATUSES = ["Pending Verification", "Under Inspection"];

/** Recomputes the cached rating average/count for a restaurant. */
async function refreshRating(restaurantId) {
  // $match does no casting, so a string id would silently match nothing and
  // reset the cached rating to zero.
  const _id = Types.ObjectId.createFromHexString(String(restaurantId));
  const [summary] = await Review.aggregate([
    { $match: { restaurant_id: _id, moderation_status: "visible" } },
    { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);

  const patch = summary
    ? { rating_average: round1(summary.average), rating_count: summary.count }
    : { rating_average: 0, rating_count: 0 };

  await Restaurant.findByIdAndUpdate(restaurantId, patch);
  return patch;
}

/**
 * Deletes every review matching `filter` and recomputes the rating cache of
 * each restaurant they belonged to. Bulk-deleting reviews without this (e.g.
 * when an account is removed) leaves rating_average counting reviews that no
 * longer exist.
 */
async function deleteReviewsAndRefreshRatings(filter) {
  const restaurantIds = await Review.distinct("restaurant_id", filter);
  const result = await Review.deleteMany(filter);
  await Promise.all(restaurantIds.map((id) => refreshRating(id)));
  return { deleted: result.deletedCount, restaurants: restaurantIds.length };
}

/**
 * Removes everything that only makes sense while the restaurant exists, plus
 * the uploaded files those records point to. Complaints are kept as part of
 * the monitoring audit trail; open ones are dismissed with an explanation.
 */
async function purgeRestaurantData(restaurant) {
  const {
    Post,
    MenuItem,
    Offer,
    Inspection,
    Supplier,
    FoodPhoto,
    Notification,
  } = require("../models");
  const { removeUploadedFile, removeMediaFiles } = require("../utils/upload");
  const restaurantId = restaurant._id;

  const [posts, menuItems, photos, inspections] = await Promise.all([
    Post.find({ restaurant_id: restaurantId }).select("media"),
    MenuItem.find({ restaurant_id: restaurantId }).select("photo_url"),
    FoodPhoto.find({ restaurant_id: restaurantId }).select("file_url"),
    Inspection.find({ restaurant_id: restaurantId }).select("evidence_photo"),
  ]);

  const result = await Promise.all([
    Post.deleteMany({ restaurant_id: restaurantId }),
    MenuItem.deleteMany({ restaurant_id: restaurantId }),
    Review.deleteMany({ restaurant_id: restaurantId }),
    Offer.deleteMany({ restaurant_id: restaurantId }),
    Inspection.deleteMany({ restaurant_id: restaurantId }),
    FoodSafetyRecord.deleteMany({ restaurant_id: restaurantId }),
    Supplier.deleteMany({ restaurant_id: restaurantId }),
    FoodPhoto.deleteMany({ restaurant_id: restaurantId }),
    Notification.deleteMany({ restaurant_id: restaurantId }),
    Complaint.updateMany(
      { restaurant_id: restaurantId, status: { $in: OPEN_COMPLAINT_STATUSES } },
      {
        status: "Dismissed",
        authority_note: "Closed automatically: the outlet was removed from Campus Foodies.",
      },
    ),
  ]);

  // Files go only after their documents, so a failed delete never leaves a
  // record pointing at a missing image.
  posts.forEach((post) => removeMediaFiles(post.media));
  menuItems.forEach((item) => removeUploadedFile(item.photo_url));
  photos.forEach((photo) => removeUploadedFile(photo.file_url));
  inspections.forEach((inspection) => removeUploadedFile(inspection.evidence_photo));
  [restaurant.photo_url, restaurant.cover_photo_url, restaurant.profile_photo_url].forEach(
    removeUploadedFile,
  );

  return result;
}

/** Recomputes the cached complaint counter for a restaurant. */
async function refreshComplaintCount(restaurantId) {
  const total = await Complaint.countDocuments({ restaurant_id: restaurantId });
  const open = await Complaint.countDocuments({
    restaurant_id: restaurantId,
    status: { $in: OPEN_COMPLAINT_STATUSES },
  });
  await Restaurant.findByIdAndUpdate(restaurantId, { complaint_count: total });
  await FoodSafetyRecord.updateOne({ restaurant_id: restaurantId }, { open_complaints: open });
  return { total, open };
}

/** Creates the safety record row for a restaurant if it is missing. */
async function ensureSafetyRecord(restaurant) {
  const existing = await FoodSafetyRecord.findOne({ restaurant_id: restaurant._id });
  if (existing) return existing;
  return FoodSafetyRecord.create({
    restaurant_id: restaurant._id,
    hygiene_score: restaurant.hygiene_score,
    safety_status: restaurant.safety_status,
    last_inspected: restaurant.last_inspected,
  });
}

/**
 * Mirrors the latest inspection outcome onto both the Restaurant document and
 * its FoodSafetyRecord so every dashboard reads consistent values.
 */
async function syncSafetyRecord(restaurantId, inspection) {
  const inspectionCount = await require("../models").Inspection.countDocuments({
    restaurant_id: restaurantId,
  });

  await Restaurant.findByIdAndUpdate(restaurantId, {
    hygiene_score: inspection.total_score,
    safety_status: inspection.decision_status,
    last_inspected: inspection.inspected_at,
  });

  await FoodSafetyRecord.findOneAndUpdate(
    { restaurant_id: restaurantId },
    {
      hygiene_score: inspection.total_score,
      safety_status: inspection.decision_status,
      last_inspected: inspection.inspected_at,
      inspection_count: inspectionCount,
      last_inspection_id: inspection._id,
      last_remarks: inspection.remarks,
      last_officer_id: inspection.officer_id,
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
}

module.exports = {
  OPEN_COMPLAINT_STATUSES,
  refreshRating,
  deleteReviewsAndRefreshRatings,
  purgeRestaurantData,
  refreshComplaintCount,
  ensureSafetyRecord,
  syncSafetyRecord,
};