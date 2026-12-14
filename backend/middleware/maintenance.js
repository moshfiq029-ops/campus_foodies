const asyncHandler = require("../utils/asyncHandler");
const { getSettings } = require("../services/settingsService");
const { userFromRequest } = require("./auth");

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Signing in must keep working so an administrator can switch maintenance off.
const ALWAYS_ALLOWED = new Set(["POST /auth/login"]);

/**
 * Maintenance mode: the portal stays readable, but every write from anyone
 * other than an administrator is refused with 503 until the toggle is cleared.
 * Mounted on /api, so req.path is relative to it.
 */
const maintenanceGuard = asyncHandler(async (req, res, next) => {
  if (!WRITE_METHODS.has(req.method)) return next();
  if (ALWAYS_ALLOWED.has(`${req.method} ${req.path}`)) return next();

  const { maintenance_mode: maintenanceOn } = await getSettings();
  if (!maintenanceOn) return next();

  const user = await userFromRequest(req);
  if (user?.role === "admin") return next();

  return res.status(503).json({
    success: false,
    message:
      "Campus Foodies is in maintenance mode. You can browse, but changes are paused until the administrator finishes.",
  });
});

module.exports = { maintenanceGuard };
