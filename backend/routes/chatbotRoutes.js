const express = require("express");
const chatbotController = require("../controllers/chatbotController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get("/status", chatbotController.getStatus);
router.post("/message", protect, chatbotController.sendMessage);
router.get("/history", protect, chatbotController.getHistory);
router.delete("/history", protect, chatbotController.clearHistory);

module.exports = router;