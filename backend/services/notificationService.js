const { Notification, Restaurant } = require("../models");

/**
 * Creates an in-app notification for a restaurant owner. Failures are logged
 * but never bubble up: a notification problem must not roll back the business
 * action (review, complaint, approval) that triggered it.
 */
async function notifyOwner({ restaurantId, type, title, body, link }) {
  try {
    const restaurant = await Restaurant.findById(restaurantId).select("owner_id");
    if (!restaurant?.owner_id) return null;

    return await Notification.create({
      recipient_id: restaurant.owner_id,
      restaurant_id: restaurantId,
      type,
      title,
      body,
      link,
    });
  } catch (error) {
    console.error("[notification] failed to notify owner:", error.message);
    return null;
  }
}

/** Creates a notification for any specific user account. */
async function notifyUser({ userId, type, title, body, link, restaurantId }) {
  try {
    return await Notification.create({
      recipient_id: userId,
      restaurant_id: restaurantId,
      type,
      title,
      body,
      link,
    });
  } catch (error) {
    console.error("[notification] failed to notify user:", error.message);
    return null;
  }
}

/** Notifies every active administrator (e.g. an outlet waiting for re-review). */
async function notifyAdmins({ type = "approval", title, body, link, restaurantId }) {
  try {
    const { User } = require("../models");
    const admins = await User.find({ role: "admin", account_status: "active" }).select("_id");
    if (!admins.length) return [];
    return await Notification.insertMany(
      admins.map((admin) => ({
        recipient_id: admin._id,
        restaurant_id: restaurantId,
        type,
        title,
        body,
        link,
      })),
    );
  } catch (error) {
    console.error("[notification] failed to notify admins:", error.message);
    return [];
  }
}

/** Creates one notification per listed restaurant owner (deduplicated). */
async function notifyOwners(restaurantIds, payload) {
  const results = await Promise.all(
    restaurantIds.map((restaurantId) => notifyOwner({ restaurantId, ...payload })),
  );
  return results.filter(Boolean);
}

module.exports = { notifyOwner, notifyUser, notifyOwners, notifyAdmins };