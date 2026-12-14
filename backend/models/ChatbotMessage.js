const mongoose = require("mongoose");

const chatbotMessageSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    session_key: { type: String, required: true, index: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, trim: true },
    intent: { type: String, trim: true },
    context_restaurant_id: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant" },
  },
  { timestamps: true },
);

chatbotMessageSchema.index({ session_key: 1, createdAt: 1 });

module.exports = { ChatbotMessage: mongoose.model("ChatbotMessage", chatbotMessageSchema) };