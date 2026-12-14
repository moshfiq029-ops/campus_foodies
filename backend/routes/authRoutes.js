const express = require("express");
const authController = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const {
  loginLimiter,
  registerLimiter,
  authorityCheckLimiter,
} = require("../middleware/rateLimit");

const router = express.Router();

router.post("/register", registerLimiter, authController.register);
router.post("/login", loginLimiter, authController.login);
router.get("/authority-check", authorityCheckLimiter, authController.authorityCheck);

router.get("/me", protect, authController.me);
router.patch("/me", protect, authController.updateProfile);
router.patch("/password", protect, authController.changePassword);
router.patch("/email", protect, authController.changeEmail);
router.delete("/account", protect, authController.deleteAccount);

module.exports = router;
