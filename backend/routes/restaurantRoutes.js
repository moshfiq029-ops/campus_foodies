const express = require("express");
const restaurantController = require("../controllers/restaurantController");
const menuController = require("../controllers/menuController");
const reviewController = require("../controllers/reviewController");
const offerController = require("../controllers/offerController");
const photoController = require("../controllers/photoController");
const postController = require("../controllers/postController");
const supplierController = require("../controllers/supplierController");
const inspectionController = require("../controllers/inspectionController");
const { protect, optionalAuth, requireRole } = require("../middleware/auth");
const { upload, uploadMedia } = require("../utils/upload");
const config = require("../config");

const router = express.Router();

/*
 * Discovery endpoints are readable anonymously so the landing page and the
 * pre-login catalogue work. `optionalAuth` still personalises the result for a
 * signed-in caller (owners see their own pending outlets, authority staff see
 * everything), and every write path below is separately protected.
 */

/* ------------------------------- listings -------------------------------- */
router.get("/", optionalAuth, restaurantController.listRestaurants);
router.get("/gates", optionalAuth, restaurantController.listGates);
router.post(
  "/",
  protect,
  requireRole("owner", "admin"),
  upload.single("photo"),
  restaurantController.createRestaurant,
);

router.get("/:id", optionalAuth, restaurantController.getRestaurant);
router.get("/:id/safety", optionalAuth, restaurantController.getSafetyHistory);
router.patch(
  "/:id",
  protect,
  requireRole("owner", "admin"),
  upload.single("photo"),
  restaurantController.updateRestaurant,
);
router.delete("/:id", protect, requireRole("owner", "admin"), restaurantController.deleteRestaurant);
router.patch(
  "/:id/location",
  protect,
  requireRole("owner", "admin"),
  restaurantController.updateLocation,
);
/* Cover framing chosen with the "Reposition" tool; presentation only, no re-approval. */
router.patch(
  "/:id/cover-position",
  protect,
  requireRole("owner", "admin"),
  restaurantController.updateCoverPosition,
);
router.patch(
  "/:id/media/:slot",
  protect,
  requireRole("owner", "admin"),
  upload.single("photo"),
  restaurantController.updateProfileMedia,
);

/* ---------------------------------- menu --------------------------------- */
router.get("/:restaurantId/menu", optionalAuth, menuController.listMenu);
router.post(
  "/:restaurantId/menu",
  protect,
  requireRole("owner", "admin"),
  upload.single("photo"),
  menuController.createMenuItem,
);

/* --------------------------------- reviews ------------------------------- */
router.get("/:restaurantId/reviews", optionalAuth, reviewController.listReviews);
router.post(
  "/:restaurantId/reviews",
  protect,
  requireRole("student"),
  reviewController.createReview,
);

/* --------------------------------- offers -------------------------------- */
router.get("/:restaurantId/offers", optionalAuth, offerController.listOffers);
router.post(
  "/:restaurantId/offers",
  protect,
  requireRole("owner", "admin"),
  offerController.createOffer,
);

/* --------------------------------- photos -------------------------------- */
router.get("/:restaurantId/photos", optionalAuth, photoController.listPhotos);
/* Official gallery photos: only the outlet's owner (checked in the controller) or an admin. */
router.post(
  "/:restaurantId/photos",
  protect,
  requireRole("owner", "admin"),
  upload.single("photo"),
  photoController.uploadPhoto,
);

/* -------------------------------- suppliers ------------------------------ */
router.get(
  "/:restaurantId/suppliers",
  protect,
  requireRole("owner", "monitoring", "admin"),
  supplierController.listSuppliers,
);
router.post(
  "/:restaurantId/suppliers",
  protect,
  requireRole("owner", "admin"),
  supplierController.createSupplier,
);

/* --------------------------------- posts --------------------------------- */
router.get("/:restaurantId/posts", optionalAuth, postController.listRestaurantPosts);
router.post(
  "/:restaurantId/posts",
  protect,
  requireRole("owner", "admin"),
  uploadMedia.array("media", config.upload.maxPostMediaFiles),
  postController.createPost,
);

/* ------------------------------ safety records --------------------------- */
router.get(
  "/:restaurantId/safety-records",
  protect,
  requireRole("owner", "monitoring", "admin"),
  inspectionController.getRestaurantSafetyRecord,
);

module.exports = router;