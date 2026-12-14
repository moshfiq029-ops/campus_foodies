const { Offer } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { requireString, optionalString, optionalNumber, optionalBoolean } = require("../utils/validators");
const { findOwnedRestaurant, assertObjectId, canSeeSafety } = require("./restaurantController");

/** GET /api/restaurants/:restaurantId/offers */
const listOffers = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");
  const filter = { restaurant_id: req.params.restaurantId };

  if (req.query.live === "true") {
    filter.is_active = true;
    filter.valid_until = { $gte: new Date() };
  }

  const offers = await Offer.find(filter).sort({ valid_until: 1 });
  res.json({ success: true, data: { offers } });
});

/** GET /api/offers - student feed of every live offer on campus. */
const listLiveOffers = asyncHandler(async (req, res) => {
  // Grades follow the admin's public safety board setting for signed-out visitors.
  const safetyFields = (await canSeeSafety(req.user)) ? " safety_status hygiene_score" : "";
  const offers = await Offer.find({ is_active: true, valid_until: { $gte: new Date() } })
    .populate({
      path: "restaurant_id",
      match: { approval_status: "approved" },
      select: `restaurant_name location_gate rating_average${safetyFields}`,
    })
    .sort({ discount_percent: -1, valid_until: 1 })
    .limit(50);

  res.json({
    success: true,
    data: { offers: offers.filter((offer) => offer.restaurant_id) },
  });
});

/** POST /api/restaurants/:restaurantId/offers */
const createOffer = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.restaurantId);

  const validUntil = new Date(req.body.valid_until);
  if (Number.isNaN(validUntil.getTime())) {
    throw ApiError.badRequest("A valid offer expiry date is required.");
  }
  if (validUntil <= new Date()) {
    throw ApiError.badRequest("Offer expiry must be in the future.");
  }

  const offer = await Offer.create({
    restaurant_id: restaurant._id,
    title: requireString(req.body.title, "Offer title", { min: 3, max: 100 }),
    description: optionalString(req.body.description, "Description", { max: 400 }) || "",
    discount_percent: optionalNumber(req.body.discount_percent, "Discount", { min: 0, max: 100 }) ?? 0,
    valid_until: validUntil,
    is_active: optionalBoolean(req.body.is_active, true),
  });

  res.status(201).json({ success: true, message: "Offer published.", data: { offer } });
});

/** PATCH /api/offers/:id */
const updateOffer = asyncHandler(async (req, res) => {
  const offer = await Offer.findById(req.params.id);
  if (!offer) throw ApiError.notFound("Offer not found.");
  await findOwnedRestaurant(req.user, offer.restaurant_id.toString());

  if (req.body.title !== undefined)
    offer.title = requireString(req.body.title, "Offer title", { min: 3, max: 100 });
  if (req.body.description !== undefined)
    offer.description = optionalString(req.body.description, "Description", { max: 400 }) || "";
  if (req.body.discount_percent !== undefined)
    offer.discount_percent =
      optionalNumber(req.body.discount_percent, "Discount", { min: 0, max: 100 }) ?? offer.discount_percent;
  if (req.body.valid_until !== undefined) {
    const validUntil = new Date(req.body.valid_until);
    if (Number.isNaN(validUntil.getTime())) throw ApiError.badRequest("Invalid expiry date.");
    offer.valid_until = validUntil;
  }
  if (req.body.is_active !== undefined)
    offer.is_active = optionalBoolean(req.body.is_active, offer.is_active);

  await offer.save();
  res.json({ success: true, message: "Offer updated.", data: { offer } });
});

/** DELETE /api/offers/:id */
const deleteOffer = asyncHandler(async (req, res) => {
  const offer = await Offer.findById(req.params.id);
  if (!offer) throw ApiError.notFound("Offer not found.");
  await findOwnedRestaurant(req.user, offer.restaurant_id.toString());

  await offer.deleteOne();
  res.json({ success: true, message: "Offer removed." });
});

/** GET /api/restaurants/:restaurantId/offers/:id - ownership helper used by UI */
const getOffer = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "offer id");
  const offer = await Offer.findById(req.params.id).populate(
    "restaurant_id",
    "restaurant_name location_gate",
  );
  if (!offer) throw ApiError.notFound("Offer not found.");
  if (req.user?.role === "owner") {
    await findOwnedRestaurant(req.user, String(offer.restaurant_id?._id || offer.restaurant_id));
  }
  res.json({ success: true, data: { offer } });
});

module.exports = {
  listOffers,
  listLiveOffers,
  createOffer,
  updateOffer,
  deleteOffer,
  getOffer,
};