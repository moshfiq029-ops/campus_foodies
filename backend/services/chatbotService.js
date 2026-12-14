const config = require("../config");
const { Restaurant, Complaint, FoodSafetyRecord, MenuItem, Offer } = require("../models");
const { escapeRegex } = require("../utils/validators");

const GREETINGS = ["hi", "hello", "hey", "salam", "assalamu alaikum", "good morning", "good evening"];

function normalize(text) {
  return String(text || "").toLowerCase().trim();
}

function formatMoney(value) {
  return `BDT ${Number(value).toLocaleString("en-BD")}`;
}

async function describeRestaurant(restaurant) {
  const [menuCount, safety] = await Promise.all([
    MenuItem.countDocuments({ restaurant_id: restaurant._id, is_available: true }),
    FoodSafetyRecord.findOne({ restaurant_id: restaurant._id }),
  ]);

  const score = safety?.hygiene_score ?? restaurant.hygiene_score;
  const grade = safety?.safety_status ?? restaurant.safety_status;
  const parts = [
    `${restaurant.restaurant_name} is located at ${restaurant.location_gate} and is currently rated ${grade} with a hygiene score of ${score}/100.`,
    `Student rating: ${restaurant.rating_average ? `${restaurant.rating_average}/5 (${restaurant.rating_count} reviews)` : "no reviews yet"}.`,
    `${menuCount} menu item(s) available right now.`,
  ];
  if (restaurant.opening_hours) parts.push(`Opening hours: ${restaurant.opening_hours}.`);
  return parts.join(" ");
}

async function answerSafetyQuestion(question) {
  const approved = await Restaurant.find({ approval_status: "approved" });
  const safe = approved.filter((item) => item.safety_status === "Grade A: Safe");
  const observed = approved.filter((item) => item.safety_status === "Under Observation");
  const suspended = approved.filter((item) => item.safety_status === "Suspended");

  if (!approved.length) {
    return "No restaurants have been approved on the portal yet, so there is no safety data to show.";
  }

  const list = (items) =>
    items.length ? items.map((item) => `${item.restaurant_name} (${item.location_gate})`).join(", ") : "none";

  return [
    `Grade A: Safe - ${list(safe)}.`,
    `Under Observation - ${list(observed)}.`,
    `Suspended - ${list(suspended)}.`,
    "Tap any restaurant card on your dashboard to see the full inspection history.",
  ].join("\n");
}

async function answerRestaurantQuestion(question) {
  const restaurants = await Restaurant.find({ approval_status: "approved" }).limit(200);
  if (!restaurants.length) return "No approved restaurants are listed yet.";

  const matched = restaurants.find((item) =>
    normalize(question).includes(normalize(item.restaurant_name)),
  );

  if (matched) return describeRestaurant(matched);

  const gateMatch = normalize(question).match(/(north gate|south gate|main gate|gate\s*\d+|food court|library)/);
  if (gateMatch) {
    const gate = gateMatch[1];
    const gateResults = restaurants.filter((item) => normalize(item.location_gate).includes(gate));
    if (gateResults.length) {
      return `${gateResults.length} restaurant(s) near ${gate}: ${gateResults
        .map((item) => `${item.restaurant_name} (${item.safety_status})`)
        .join(", ")}.`;
    }
    return `I could not find any approved restaurant near ${gate}.`;
  }

  return `I can tell you about ${restaurants.length} approved restaurants. Ask me about a specific one, for example "${restaurants[0].restaurant_name}".`;
}

async function answerComplaintQuestion(user, question) {
  if (!user) return "Please sign in with your student account to check complaint tickets.";
  if (user.role !== "student") {
    return "Complaint tracking is available from the student dashboard. Monitoring officers can use the complaint queue instead.";
  }

  const complaints = await Complaint.find({ student_id: user._id })
    .populate("restaurant_id", "restaurant_name")
    .sort({ createdAt: -1 })
    .limit(10);

  if (!complaints.length)
    return "You have not filed any complaints yet. Open a restaurant card and use the Submit Grievance button to report an issue.";

  const ticketMatch = normalize(question).match(/cf-[a-z0-9]+/);
  if (ticketMatch) {
    const found = complaints.find((item) => normalize(item.ticket_code) === ticketMatch[0]);
    if (!found) return `I could not find ticket ${ticketMatch[0].toUpperCase()} in your history.`;
    return `Ticket ${found.ticket_code} against ${found.restaurant_id?.restaurant_name || "a restaurant"} is currently "${found.status}".${found.authority_note ? ` Officer note: ${found.authority_note}` : ""}`;
  }

  return [
    `You have ${complaints.length} recent complaint(s):`,
    ...complaints.map(
      (item) =>
        `- ${item.ticket_code} - ${item.restaurant_id?.restaurant_name || "restaurant"}: ${item.status}`,
    ),
  ].join("\n");
}

async function answerOfferQuestion() {
  const offers = await Offer.find({ is_active: true, valid_until: { $gte: new Date() } })
    .populate("restaurant_id", "restaurant_name location_gate")
    .sort({ discount_percent: -1 })
    .limit(10);

  if (!offers.length) return "There are no live offers right now. Check back after the next meal break!";

  return [
    "Live offers today:",
    ...offers.map(
      (offer) =>
        `- ${offer.restaurant_id?.restaurant_name || "Restaurant"}: ${offer.title}${offer.discount_percent ? ` (${offer.discount_percent}% off)` : ""}, valid until ${offer.valid_until.toLocaleDateString()}.`,
    ),
  ].join("\n");
}

async function answerBudgetQuestion(question) {
  const budgetMatch = normalize(question).match(/(\d{2,4})/);
  const budget = budgetMatch ? Number(budgetMatch[1]) : 100;

  const items = await MenuItem.find({
    is_available: true,
    price: { $lte: budget },
  })
    .populate({ path: "restaurant_id", match: { approval_status: "approved" }, select: "restaurant_name location_gate safety_status" })
    .sort({ price: 1 })
    .limit(8);

  const usable = items.filter((item) => item.restaurant_id);
  if (!usable.length) return `I could not find available menu items under ${formatMoney(budget)}.`;

  return [
    `Available under ${formatMoney(budget)}:`,
    ...usable.map(
      (item) =>
        `- ${item.food_name} - ${formatMoney(item.price)} at ${item.restaurant_id.restaurant_name} (${item.restaurant_id.safety_status})`,
    ),
  ].join("\n");
}

function answerHelpQuestion() {
  return [
    "I am the Campus Foodies assistant. I can help with:",
    "- Food safety grades and hygiene scores",
    "- Restaurant locations, menus and opening hours",
    "- Your complaint ticket status",
    "- Live offers and student budget picks",
    "Ask something like: \"Is Campus Dine safe?\" or \"Show offers\".",
  ].join("\n");
}

/** Built-in rule engine used when no external AI provider is configured. */
async function localAnswer(question, user) {
  const text = normalize(question);
  if (!text) return answerHelpQuestion();
  if (GREETINGS.some((greeting) => text === greeting || text.startsWith(`${greeting} `)))
    return `Hello${user ? ` ${user.full_name.split(" ")[0]}` : ""}! ${answerHelpQuestion()}`;

  if (/(help|what can you do|how do i)/.test(text)) return answerHelpQuestion();
  if (/(offer|discount|deal|promo)/.test(text)) return answerOfferQuestion();
  if (/(complaint|ticket|grievance|cf-)/.test(text)) return answerComplaintQuestion(user, question);
  if (/(safe|safety|hygiene|grade|inspection|clean)/.test(text)) {
    // User text is escaped before it reaches $regex: input such as "is (safe"
    // would otherwise be an invalid pattern and crash the request with a 500.
    const restaurant = await Restaurant.findOne({
      approval_status: "approved",
      restaurant_name: { $regex: escapeRegex(normalize(question).slice(0, 40)), $options: "i" },
    });
    if (restaurant && text.split(" ").length <= 8) return describeRestaurant(restaurant);
    return answerSafetyQuestion(question);
  }
  if (/(budget|cheap|affordable|under|taka|tk|bdt)/.test(text)) return answerBudgetQuestion(question);
  if (/(menu|food|eat|price|cost)/.test(text)) return answerRestaurantQuestion(question);
  if (/(where|location|gate|map|address|near)/.test(text)) return answerRestaurantQuestion(question);

  return `${answerRestaurantQuestion(question)}`;
}

async function callExternalProvider(messages) {
  const response = await fetch(config.chatbot.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(config.chatbot.apiKey ? { Authorization: `Bearer ${config.chatbot.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: config.chatbot.model || undefined,
      messages,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    throw new Error(`Chatbot provider responded with ${response.status}`);
  }

  const payload = await response.json();
  const answer =
    payload?.choices?.[0]?.message?.content ||
    payload?.reply ||
    payload?.message ||
    payload?.output_text;
  if (!answer) throw new Error("Chatbot provider returned an empty response.");
  return String(answer).trim();
}

/**
 * Answers a chatbot question. Uses the configured external provider when
 * available and always falls back to the local rule engine on failure.
 */
async function ask(question, { user, history = [] } = {}) {
  const context = await localAnswer(question, user);

  if (!config.chatbot.externalEnabled) {
    return { reply: context, source: "local" };
  }

  const systemPrompt = [
    "You are the Campus Foodies assistant for a university campus food safety portal.",
    "Answer briefly and only using the verified data below. Do not invent restaurants or scores.",
    `Verified data:\n${context}`,
  ].join("\n");

  const messages = [
    { role: "system", content: systemPrompt },
    ...history.slice(-6).map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: question },
  ];

  try {
    const reply = await callExternalProvider(messages);
    return { reply, source: config.chatbot.provider || "external" };
  } catch (error) {
    console.warn("[chatbot] external provider failed, using local engine:", error.message);
    return { reply: context, source: "local", provider_error: error.message };
  }
}

module.exports = { ask, localAnswer };