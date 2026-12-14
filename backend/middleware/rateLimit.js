const { rateLimit } = require("express-rate-limit");
const config = require("../config");

const windowMs = config.rateLimit.windowMinutes * 60 * 1000;

/** Shared options: standard RateLimit headers and the API's JSON error shape. */
function buildLimiter({ max, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests,
    handler: (req, res, next, options) => {
      res.status(options.statusCode).json({ success: false, message });
    },
  });
}

/** Counts failed sign-ins only, so an attacker cannot guess passwords at speed. */
const loginLimiter = buildLimiter({
  max: config.rateLimit.loginMax,
  skipSuccessfulRequests: true,
  message: "Too many failed sign-in attempts. Please wait a few minutes and try again.",
});

const registerLimiter = buildLimiter({
  max: config.rateLimit.registerMax,
  message: "Too many registration attempts from this device. Please try again later.",
});

/** The authority code unlocks staff accounts, so guessing it must stay slow. */
const authorityCheckLimiter = buildLimiter({
  max: config.rateLimit.authorityCheckMax,
  message: "Too many authority code checks. Please try again later.",
});

/**
 * Ticket tracking works without an account, so unknown codes are limited:
 * only failed lookups count, and a real ticket holder is never slowed down.
 */
const trackLimiter = buildLimiter({
  max: config.rateLimit.trackMax,
  skipSuccessfulRequests: true,
  message: "Too many ticket lookups that did not match. Please check the code and try again later.",
});

module.exports = { loginLimiter, registerLimiter, authorityCheckLimiter, trackLimiter };
