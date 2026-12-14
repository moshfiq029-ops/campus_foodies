const jwt = require("jsonwebtoken");
const config = require("../config");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { User } = require("../models");

/** Reads the bearer token from the Authorization header. */
function extractToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
}

/** Verifies the JWT and attaches the current user to req.user. */
/**
 * True for a token signed before the account's last password change, so a
 * changed password signs out every other session. Accounts that never
 * changed their password have no timestamp and are unaffected.
 */
function issuedBeforePasswordChange(payload, user) {
  if (!user.password_changed_at || !payload.iat) return false;
  return payload.iat * 1000 < user.password_changed_at.getTime();
}

const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized("Authentication token is missing.");

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Session expired. Please sign in again."
        : "Invalid authentication token.";
    throw ApiError.unauthorized(message);
  }

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized("This account no longer exists.");
  if (user.account_status === "suspended")
    throw ApiError.forbidden("This account has been suspended by the administrator.");
  if (issuedBeforePasswordChange(payload, user)) {
    throw ApiError.unauthorized("Your password was changed. Please sign in again.");
  }

  req.user = user;
  next();
});

/**
 * Attaches req.user when a valid token is present but never rejects the request.
 * Used by public discovery routes that reveal more data to signed-in viewers
 * (e.g. owners see their own pending outlets, authority sees everything).
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const user = await userFromRequest(req);
  if (user) req.user = user;
  return next();
});

/**
 * Resolves the active user behind the request's bearer token, or null when the
 * token is missing, invalid, expired, or belongs to a suspended account.
 */
async function userFromRequest(req) {
  const token = extractToken(req);
  if (!token) return null;

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user || user.account_status === "suspended" || issuedBeforePasswordChange(payload, user)) {
      return null;
    }
    return user;
  } catch {
    // A bad token on a public route is treated as an anonymous visitor.
    return null;
  }
}

/** Restricts a route to the listed roles. Must run after protect. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized("Authentication required."));
    if (!roles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(`Only ${roles.join(" / ")} accounts can perform this action.`),
      );
    }
    return next();
  };
}

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

module.exports = { protect, optionalAuth, requireRole, signToken, userFromRequest };