const express = require("express");
const reviewController = require("../controllers/reviewController");
const postController = require("../controllers/postController");
const evidenceController = require("../controllers/evidenceController");
const photoController = require("../controllers/photoController");
const offerController = require("../controllers/offerController");
const supplierController = require("../controllers/supplierController");
const { protect, optionalAuth, requireRole } = require("../middleware/auth");
const { uploadMedia } = require("../utils/upload");
const config = require("../config");

/*
 * This router is mounted on /api itself, so authentication is attached per
 * route. A router-wide `router.use(protect)` would answer every unknown /api
 * path with 401 before the JSON 404 handler in app.js could run.
 */
const router = express.Router();

const ownerOrAdmin = [protect, requireRole("owner", "admin")];
const staff = [protect, requireRole("monitoring", "admin")];

/* --------------------------------- offers -------------------------------- */
/* Live offers are part of the public landing page, so they stay readable. */
router.get("/offers", optionalAuth, offerController.listLiveOffers);
router.get("/offers/:id", optionalAuth, offerController.getOffer);
router.patch("/offers/:id", ...ownerOrAdmin, offerController.updateOffer);
router.delete("/offers/:id", ...ownerOrAdmin, offerController.deleteOffer);

/* --------------------------------- posts --------------------------------- */
/* Declared before "/posts/:id" so the literal segment is not swallowed by the param. */
router.get("/posts/mine", ...ownerOrAdmin, postController.listOwnPosts);
/* The public post detail view is readable without an account. */
router.get("/posts/:id", optionalAuth, postController.getPost);
router.patch(
  "/posts/:id",
  ...ownerOrAdmin,
  uploadMedia.array("media", config.upload.maxPostMediaFiles),
  postController.updatePost,
);
router.delete("/posts/:id", ...ownerOrAdmin, postController.deletePost);
router.delete("/posts/:id/media/:mediaId", ...ownerOrAdmin, postController.deletePostMedia);

/* --------------------------------- reviews ------------------------------- */
router.patch("/reviews/:id", protect, reviewController.updateReview);
router.delete("/reviews/:id", protect, reviewController.deleteReview);
router.patch("/reviews/:id/reply", ...ownerOrAdmin, reviewController.replyToReview);
router.patch("/reviews/:id/moderation", protect, requireRole("admin"), reviewController.moderateReview);

/* -------------------------------- evidence ------------------------------- */
router.get("/evidence", ...staff, evidenceController.listEvidence);
router.patch("/evidence/:id/verify", ...staff, evidenceController.verifyEvidence);
router.delete("/evidence/:id", protect, evidenceController.deleteEvidence);

/* --------------------------------- photos -------------------------------- */
router.delete("/photos/:id", protect, photoController.deletePhoto);
router.patch("/photos/:id/approval", protect, requireRole("admin"), photoController.moderatePhoto);

/* -------------------------------- suppliers ------------------------------ */
router.get("/suppliers", ...staff, supplierController.listAllSuppliers);
router.patch("/suppliers/:id", ...ownerOrAdmin, supplierController.updateSupplier);
router.patch("/suppliers/:id/audit", ...staff, supplierController.auditSupplier);
router.delete("/suppliers/:id", ...ownerOrAdmin, supplierController.deleteSupplier);

module.exports = router;
