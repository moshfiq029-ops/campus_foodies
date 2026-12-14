const { Post, Restaurant } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { toMediaEntries, removeMediaFiles, removeUploadedFile } = require("../utils/upload");
const { optionalString } = require("../utils/validators");
const {
  assertObjectId,
  findOwnedRestaurant,
  isStaff,
  ownsRestaurant,
} = require("./restaurantController");

const MAX_BODY = 2000;

/** Parses a comma separated id list from a multipart field. */
function parseRemovedMedia(raw) {
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map((item) => item.trim())
    .filter((item) => /^[a-f\d]{24}$/i.test(item));
}

/**
 * GET /api/restaurants/:restaurantId/posts
 * Public timeline, newest first. The timeline of an outlet that is not
 * approved is private to its owner and staff, and unpublished posts stay
 * hidden unless the caller owns the restaurant or is an administrator.
 */
const listRestaurantPosts = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");

  const filter = { restaurant_id: req.params.restaurantId };
  const restaurant = await Restaurant.findById(req.params.restaurantId).select(
    "owner_id approval_status",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  const isOwner = ownsRestaurant(req.user, restaurant);
  if (restaurant.approval_status !== "approved" && !isOwner && !isStaff(req.user)) {
    throw ApiError.forbidden("This restaurant is not published yet.");
  }

  const isAdmin = req.user?.role === "admin";
  if (!isOwner && !isAdmin) filter.is_published = true;

  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
  const page = Math.max(Number(req.query.page) || 1, 1);

  const [posts, total] = await Promise.all([
    Post.find(filter)
      .populate("author_id", "full_name role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Post.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { posts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

/** GET /api/posts/:id */
const getPost = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "post id");
  const post = await Post.findById(req.params.id).populate("author_id", "full_name role");
  if (!post) throw ApiError.notFound("Post not found.");

  // A draft, or any post of an outlet that is not approved, is visible only to
  // the owner and staff. Others get a 404 so the id reveals nothing.
  const restaurant = await Restaurant.findById(post.restaurant_id).select("owner_id approval_status");
  const privileged = req.user?.role === "admin" || (restaurant && ownsRestaurant(req.user, restaurant));
  const publiclyVisible = post.is_published && restaurant?.approval_status === "approved";
  if (!publiclyVisible && !privileged && !(post.is_published && isStaff(req.user))) {
    throw ApiError.notFound("Post not found.");
  }

  res.json({ success: true, data: { post } });
});

/** GET /api/owner/posts?restaurant_id= — the signed-in owner's own posts. */
const listOwnPosts = asyncHandler(async (req, res) => {
  const filter = { author_id: req.user._id };

  if (req.query.restaurant_id) {
    filter.restaurant_id = assertObjectId(req.query.restaurant_id, "restaurant id");
  }

  const posts = await Post.find(filter)
    .populate("restaurant_id", "restaurant_name profile_photo_url location_gate")
    .sort({ createdAt: -1 })
    .limit(200);

  res.json({ success: true, data: { posts } });
});

/**
 * POST /api/restaurants/:restaurantId/posts
 * Multipart: `media` files + optional `body`. Ownership comes from the route's
 * restaurant id, verified against the authenticated user.
 */
const createPost = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.restaurantId);

  let media = [];
  try {
    media = toMediaEntries(req.files || []);
  } catch (error) {
    removeMediaFiles((req.files || []).map((file) => ({ url: `/uploads/${file.filename}` })));
    throw error;
  }

  const body = optionalString(req.body.body, "Post text", { max: MAX_BODY }) || "";
  if (!body.trim() && media.length === 0) {
    removeMediaFiles(media);
    throw ApiError.badRequest("Write something or attach at least one photo/video.");
  }

  const post = await Post.create({
    restaurant_id: restaurant._id,
    author_id: req.user._id,
    body,
    media,
    is_published: req.body.is_published !== "false",
  });

  res.status(201).json({ success: true, message: "Post published.", data: { post } });
});

/**
 * PATCH /api/posts/:id
 * Accepts new media, removal of existing media by id, and an edited body.
 */
const updatePost = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "post id");

  const post = await Post.findById(req.params.id);
  if (!post) throw ApiError.notFound("Post not found.");
  await findOwnedRestaurant(req.user, post.restaurant_id);

  const removedIds = parseRemovedMedia(req.body.remove_media);
  const keptMedia = post.media.filter((entry) => !removedIds.includes(String(entry._id)));
  const removedMedia = post.media.filter((entry) => removedIds.includes(String(entry._id)));

  let addedMedia = [];
  try {
    addedMedia = toMediaEntries(req.files || []);
  } catch (error) {
    removeMediaFiles((req.files || []).map((file) => ({ url: `/uploads/${file.filename}` })));
    throw error;
  }

  const nextBody =
    req.body.body !== undefined ? optionalString(req.body.body, "Post text", { max: MAX_BODY }) || "" : post.body;

  if (!nextBody.trim() && keptMedia.length + addedMedia.length === 0) {
    removeMediaFiles(addedMedia);
    throw ApiError.badRequest("A post needs text or at least one photo/video.");
  }

  post.body = nextBody;
  post.media = [...keptMedia, ...addedMedia];
  if (req.body.is_published !== undefined) post.is_published = req.body.is_published !== "false";
  post.edited_at = new Date();

  await post.save();
  removeMediaFiles(removedMedia);

  res.json({ success: true, message: "Post updated.", data: { post } });
});

/** DELETE /api/posts/:id — removes the post and every file it references. */
const deletePost = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "post id");

  const post = await Post.findById(req.params.id);
  if (!post) throw ApiError.notFound("Post not found.");
  await findOwnedRestaurant(req.user, post.restaurant_id);

  removeMediaFiles(post.media);
  await post.deleteOne();

  res.json({ success: true, message: "Post deleted." });
});

/** DELETE /api/posts/:id/media/:mediaId — removes a single attachment. */
const deletePostMedia = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "post id");

  const post = await Post.findById(req.params.id);
  if (!post) throw ApiError.notFound("Post not found.");
  await findOwnedRestaurant(req.user, post.restaurant_id);

  const entry = post.media.id(req.params.mediaId);
  if (!entry) throw ApiError.notFound("Attachment not found.");

  const remaining = post.media.filter((item) => String(item._id) !== String(entry._id));
  if (!post.body.trim() && remaining.length === 0) {
    throw ApiError.badRequest("A post needs text or at least one photo/video.");
  }

  post.media = remaining;
  post.edited_at = new Date();
  await post.save();

  removeUploadedFile(entry.url);
  res.json({ success: true, message: "Attachment removed.", data: { post } });
});

module.exports = {
  listRestaurantPosts,
  getPost,
  listOwnPosts,
  createPost,
  updatePost,
  deletePost,
  deletePostMedia,
};