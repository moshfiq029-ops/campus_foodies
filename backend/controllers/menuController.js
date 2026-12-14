const { MenuItem, Restaurant, FOOD_CATEGORIES } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { fileUrl, removeUploadedFile } = require("../utils/upload");
const { requireString, optionalString, requireEnum, requireNumber, optionalBoolean } = require("../utils/validators");
const { findOwnedRestaurant, assertObjectId } = require("./restaurantController");

/** GET /api/restaurants/:restaurantId/menu */
const listMenu = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");
  const restaurant = await Restaurant.findById(req.params.restaurantId).select(
    "_id restaurant_name owner_id approval_status",
  );
  if (!restaurant) throw ApiError.notFound("Restaurant not found.");

  const isOwner = req.user && String(restaurant.owner_id) === String(req.user._id);
    const isPrivileged = ["admin", "monitoring"].includes(req.user?.role);
  if (restaurant.approval_status !== "approved" && !isOwner && !isPrivileged) {
    throw ApiError.forbidden("This restaurant is not published yet.");
  }

  const filter = { restaurant_id: restaurant._id };
  if (req.query.available === "true") filter.is_available = true;
  if (req.query.category) filter.category = req.query.category;

  const items = await MenuItem.find(filter).sort({ category: 1, food_name: 1 });
  res.json({
    success: true,
    data: {
      menu: items,
      restaurant: {
        _id: restaurant._id,
        restaurant_name: restaurant.restaurant_name,
        approval_status: restaurant.approval_status,
      },
    },
  });
});

/** POST /api/restaurants/:restaurantId/menu */
const createMenuItem = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.restaurantId);

  const item = await MenuItem.create({
    restaurant_id: restaurant._id,
    food_name: requireString(req.body.food_name, "Food name", { min: 2, max: 80 }),
    description: optionalString(req.body.description, "Description", { max: 400 }) || "",
    category: req.body.category
      ? requireEnum(req.body.category, "Category", FOOD_CATEGORIES)
      : "Other",
    price: requireNumber(req.body.price, "Price", { min: 1, max: 100000 }),
    photo_url: fileUrl(req.file),
    is_available: optionalBoolean(req.body.is_available, true),
  });

  res.status(201).json({ success: true, message: "Menu item added.", data: { item } });
});

/** PATCH /api/menu/:id */
const updateMenuItem = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) throw ApiError.notFound("Menu item not found.");
  await findOwnedRestaurant(req.user, item.restaurant_id.toString());

  if (req.body.food_name !== undefined)
    item.food_name = requireString(req.body.food_name, "Food name", { min: 2, max: 80 });
  if (req.body.description !== undefined)
    item.description = optionalString(req.body.description, "Description", { max: 400 }) || "";
  if (req.body.category !== undefined)
    item.category = requireEnum(req.body.category, "Category", FOOD_CATEGORIES);
  if (req.body.price !== undefined)
    item.price = requireNumber(req.body.price, "Price", { min: 1, max: 100000 });
  if (req.body.is_available !== undefined)
    item.is_available = optionalBoolean(req.body.is_available, item.is_available);
  if (req.file) {
    removeUploadedFile(item.photo_url);
    item.photo_url = fileUrl(req.file);
  }

  await item.save();
  res.json({ success: true, message: "Menu item updated.", data: { item } });
});

/** DELETE /api/menu/:id */
const deleteMenuItem = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) throw ApiError.notFound("Menu item not found.");
  await findOwnedRestaurant(req.user, item.restaurant_id.toString());

  removeUploadedFile(item.photo_url);
  await item.deleteOne();
  res.json({ success: true, message: "Menu item deleted." });
});

module.exports = { listMenu, createMenuItem, updateMenuItem, deleteMenuItem };