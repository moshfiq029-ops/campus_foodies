const { Review, Restaurant } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { refreshRating } = require("../services/restaurantService");
const { notifyOwner } = require("../services/notificationService");
const { requireNumber, requireString, optionalString, optionalBoolean } = require("../utils/validators");
const { assertObjectId } = require("./restaurantController");

/** GET /api/restaurants/:restaurantId/reviews */
const listReviews = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");
  const isStaff = ["monitoring", "admin"].includes(req.user?.role);

  const filter = { restaurant_id: req.params.restaurantId };
  if (!isStaff) filter.moderation_status = "visible";

  const reviews = await Review.find(filter)
    .populate("student_id", "full_name department student_id")
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ success: true, data: { reviews } });
});

/**
 * POST /api/restaurants/:restaurantId/reviews
 * A student may review a restaurant once; reposting updates the review.
 */
const createReview = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");

  const restaurant = await Restaurant.findById(req.params.restaurantId).select(
    "_id restaurant_name approval_status",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");
  if (restaurant.approval_status !== "approved") {
    throw ApiError.badRequest("You can only review approved restaurants.");
  }

  const rating = requireNumber(req.body.rating, "Rating", { min: 1, max: 5 });
  const comment = requireString(req.body.comment, "Review comment", { min: 3, max: 800 });

    const previous = await Review.findOne({
      student_id: req.user._id,
      restaurant_id: restaurant._id,
    }).select("_id");

  const review = await Review.findOneAndUpdate(
    { student_id: req.user._id, restaurant_id: restaurant._id },
    { rating, comment, moderation_status: "visible" },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
  );

  const summary = await refreshRating(restaurant._id);

    // Only a brand-new review is worth pinging the owner about; edits would
    // otherwise spam the notification feed on every re-submit.
    if (!previous) {
      await notifyOwner({
        restaurantId: restaurant._id,
        type: "review",
        title: `New ${rating}-star review for ${restaurant.restaurant_name}`,
        body: comment.length > 160 ? `${comment.slice(0, 157)}…` : comment,
        link: "/owner/reviews",
      });
    }

  res.status(201).json({
    success: true,
    message: "Thanks! Your review has been saved.",
    data: { review, rating_average: summary.rating_average, rating_count: summary.rating_count },
  });
});

/** PATCH /api/reviews/:id - students edit their own review. */
const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw ApiError.notFound("Review not found.");

  const isAuthor = String(review.student_id) === String(req.user._id);
  if (!isAuthor && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only edit your own review.");
  }

  if (req.body.rating !== undefined)
    review.rating = requireNumber(req.body.rating, "Rating", { min: 1, max: 5 });
  if (req.body.comment !== undefined)
    review.comment = requireString(req.body.comment, "Review comment", { min: 3, max: 800 });

  await review.save();
  await refreshRating(review.restaurant_id);

  res.json({ success: true, message: "Review updated.", data: { review } });
});

/** DELETE /api/reviews/:id */
const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw ApiError.notFound("Review not found.");

  const isAuthor = String(review.student_id) === String(req.user._id);
  if (!isAuthor && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only delete your own review.");
  }

  await review.deleteOne();
  await refreshRating(review.restaurant_id);

  res.json({ success: true, message: "Review deleted." });
});

/** PATCH /api/reviews/:id/reply - restaurant owner public reply. */
const replyToReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id).populate("restaurant_id", "owner_id");
  if (!review) throw ApiError.notFound("Review not found.");

  if (String(review.restaurant_id?.owner_id) !== String(req.user._id) && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only reply to reviews on your own restaurant.");
  }

  review.owner_reply = requireString(req.body.owner_reply, "Reply", { min: 2, max: 600 });
  review.owner_replied_at = new Date();
  await review.save();

  res.json({ success: true, message: "Reply published.", data: { review } });
});

/** PATCH /api/reviews/:id/moderation - admin hides/unhides abusive reviews. */
const moderateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw ApiError.notFound("Review not found.");

  const isVisible = optionalBoolean(req.body.is_visible, true);
  review.moderation_status = isVisible ? "visible" : "hidden";
  review.moderation_note = optionalString(req.body.moderation_note, "Moderation note", { max: 400 });
  await review.save();

  await refreshRating(review.restaurant_id);
  res.json({
    success: true,
    message: isVisible ? "Review restored." : "Review hidden from students.",
    data: { review },
  });
});

module.exports = {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
  replyToReview,
  moderateReview,
};