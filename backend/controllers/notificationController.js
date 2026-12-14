const { Notification } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { assertObjectId } = require("./restaurantController");

const MAX_LIST = 100;

/** GET /api/notifications?unread=true&limit=30 — the caller's own feed only. */
const listNotifications = asyncHandler(async (req, res) => {
  const filter = { recipient_id: req.user._id };
  if (req.query.unread === "true") filter.is_read = false;

  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), MAX_LIST);

  const [notifications, unread] = await Promise.all([
    Notification.find(filter)
      .populate("restaurant_id", "restaurant_name")
      .sort({ createdAt: -1 })
      .limit(limit),
    Notification.countDocuments({ recipient_id: req.user._id, is_read: false }),
  ]);

  res.json({ success: true, data: { notifications, unread_count: unread } });
});

/** GET /api/notifications/unread-count — badge poll. */
const unreadCount = asyncHandler(async (req, res) => {
  const total = await Notification.countDocuments({
    recipient_id: req.user._id,
    is_read: false,
  });
  res.json({ success: true, data: { unread_count: total } });
});

/** PATCH /api/notifications/:id/read */
const markRead = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "notification id");

  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient_id: req.user._id },
    { is_read: true, read_at: new Date() },
    { returnDocument: "after" },
  );
  // A notification belonging to someone else is reported as missing so the
  // endpoint cannot be used to probe other accounts' ids.
  if (!notification) throw ApiError.notFound("Notification not found.");

  const unread = await Notification.countDocuments({
    recipient_id: req.user._id,
    is_read: false,
  });

  res.json({ success: true, message: "Marked as read.", data: { notification, unread_count: unread } });
});

/** PATCH /api/notifications/read-all */
const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { recipient_id: req.user._id, is_read: false },
    { is_read: true, read_at: new Date() },
  );

  res.json({
    success: true,
    message: result.modifiedCount ? `${result.modifiedCount} notification(s) marked as read.` : "Nothing to mark.",
    data: { updated: result.modifiedCount, unread_count: 0 },
  });
});

/** DELETE /api/notifications/:id */
const deleteNotification = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "notification id");

  const deleted = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient_id: req.user._id,
  });
  if (!deleted) throw ApiError.notFound("Notification not found.");

  res.json({ success: true, message: "Notification dismissed." });
});

module.exports = { listNotifications, unreadCount, markRead, markAllRead, deleteNotification };