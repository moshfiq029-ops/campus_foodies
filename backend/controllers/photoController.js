const { FoodPhoto, Restaurant } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { fileUrl, removeUploadedFile } = require("../utils/upload");
const { optionalString, optionalBoolean } = require("../utils/validators");
const {
  assertObjectId,
  findOwnedRestaurant,
  isStaff,
  ownsRestaurant,
} = require("./restaurantController");

/** GET /api/restaurants/:restaurantId/photos */
const listPhotos = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");
  const restaurant = await Restaurant.findById(req.params.restaurantId).select(
    "owner_id approval_status",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");
  if (
    restaurant.approval_status !== "approved" &&
    !ownsRestaurant(req.user, restaurant) &&
    !isStaff(req.user)
  ) {
    throw ApiError.forbidden("This restaurant is not published yet.");
  }

  const photos = await FoodPhoto.find({ restaurant_id: req.params.restaurantId, is_approved: true })
    .populate("uploaded_by", "full_name role")
    .sort({ createdAt: -1 })
    .limit(60);

  res.json({ success: true, data: { photos } });
});

/**
 * POST /api/restaurants/:restaurantId/photos
 * Official gallery photos: only the outlet's owner or an admin may upload.
 */
const uploadPhoto = asyncHandler(async (req, res) => {
  let restaurant;
  try {
    restaurant = await findOwnedRestaurant(req.user, req.params.restaurantId);
  } catch (error) {
    if (req.file) removeUploadedFile(fileUrl(req.file));
    throw error;
  }
  if (!req.file) throw ApiError.badRequest("An image file is required.");
  if (restaurant.approval_status !== "approved") {
    removeUploadedFile(fileUrl(req.file));
    throw ApiError.badRequest("Photos can only be added to approved restaurants.");
  }

  const photo = await FoodPhoto.create({
    restaurant_id: restaurant._id,
    uploaded_by: req.user._id,
    file_url: fileUrl(req.file),
    caption: optionalString(req.body.caption, "Caption", { max: 200 }) || "",
  });

  res.status(201).json({ success: true, message: "Photo uploaded.", data: { photo } });
});

/** DELETE /api/photos/:id */
const deletePhoto = asyncHandler(async (req, res) => {
  const photo = await FoodPhoto.findById(req.params.id);
  if (!photo) throw ApiError.notFound("Photo not found.");

  if (String(photo.uploaded_by) !== String(req.user._id) && req.user.role !== "admin") {
    throw ApiError.forbidden("You can only delete photos you uploaded.");
  }

  removeUploadedFile(photo.file_url);
  await photo.deleteOne();
  res.json({ success: true, message: "Photo deleted." });
});

/** PATCH /api/photos/:id/approval - admin moderation of the public gallery. */
const moderatePhoto = asyncHandler(async (req, res) => {
  const photo = await FoodPhoto.findById(req.params.id);
  if (!photo) throw ApiError.notFound("Photo not found.");

  // Accepts a JSON boolean or the strings "true"/"false" from form posts.
  photo.is_approved = optionalBoolean(req.body.is_approved, true);
  await photo.save();
  res.json({ success: true, message: photo.is_approved ? "Photo approved." : "Photo hidden.", data: { photo } });
});

module.exports = { listPhotos, uploadPhoto, deletePhoto, moderatePhoto };