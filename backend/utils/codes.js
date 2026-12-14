const crypto = require("crypto");

/** Deterministic-enough unique ticket code, e.g. CF-A1B2C3D4 */
function generateTicketCode(prefix = "CF") {
  return `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

/** Round a number to 1 decimal (percentage / rating helpers). */
function round1(value) {
  return Math.round(value * 10) / 10;
}

module.exports = { generateTicketCode, round1 };
