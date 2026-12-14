const express = require("express");
const menuController = require("../controllers/menuController");
const { protect, requireRole } = require("../middleware/auth");
const { upload } = require("../utils/upload");

const router = express.Router();

router.use(protect);

router.patch("/:id", requireRole("owner", "admin"), upload.single("photo"), menuController.updateMenuItem);
router.delete("/:id", requireRole("owner", "admin"), menuController.deleteMenuItem);

module.exports = router;