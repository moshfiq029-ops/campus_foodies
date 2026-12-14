const { ChatbotMessage } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const chatbotService = require("../services/chatbotService");
const { requireString } = require("../utils/validators");
const config = require("../config");

/**
 * Conversation key derived from the authenticated account only. Any
 * `session_key` the client sends is ignored, otherwise one user could read or
 * wipe another user's history by guessing `user:<their id>`.
 */
const sessionKeyFor = (user) => `user:${user._id}`;

/** POST /api/chatbot/message (signed-in users) */
const sendMessage = asyncHandler(async (req, res) => {
  const question = requireString(req.body.message, "Message", { min: 1, max: 600 });
  const sessionKey = sessionKeyFor(req.user);

  const history = await ChatbotMessage.find({ session_key: sessionKey })
    .sort({ createdAt: -1 })
    .limit(6);

  const ordered = history.reverse().map((item) => ({ role: item.role, content: item.content }));

  const result = await chatbotService.ask(question, { user: req.user, history: ordered });

  await ChatbotMessage.insertMany([
    {
      user_id: req.user._id,
      session_key: sessionKey,
      role: "user",
      content: question,
    },
    {
      user_id: req.user._id,
      session_key: sessionKey,
      role: "assistant",
      content: result.reply,
      intent: result.source,
    },
  ]);

  res.json({
    success: true,
    data: {
      reply: result.reply,
      source: result.source,
      external_ai_enabled: config.chatbot.externalEnabled,
      session_key: sessionKey,
    },
  });
});

/** GET /api/chatbot/history - the caller's own conversation only. */
const getHistory = asyncHandler(async (req, res) => {
  const messages = await ChatbotMessage.find({ session_key: sessionKeyFor(req.user) })
    .sort({ createdAt: 1 })
    .limit(50);

  res.json({ success: true, data: { messages } });
});

/** DELETE /api/chatbot/history - clears the caller's own conversation only. */
const clearHistory = asyncHandler(async (req, res) => {
  await ChatbotMessage.deleteMany({ session_key: sessionKeyFor(req.user) });
  res.json({ success: true, message: "Chat history cleared." });
});

/** GET /api/chatbot/status - tells the UI whether external AI is wired up. */
const getStatus = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      external_ai_enabled: config.chatbot.externalEnabled,
      provider: config.chatbot.externalEnabled ? config.chatbot.provider || "custom" : "built-in",
      capabilities: [
        "Food safety grades",
        "Restaurant info and menus",
        "Complaint ticket tracking",
        "Live offers",
        "Budget recommendations",
      ],
    },
  });
});

module.exports = { sendMessage, getHistory, clearHistory, getStatus };
