const config = require("../config");
const ApiError = require("./ApiError");

const ALLOWED_GRADES = ["Grade A: Safe", "Under Observation", "Suspended"];

const asString = (value) =>
  value === undefined || value === null ? value : String(value).trim();

/** Required string with a min/max length, returns trimmed value. */
function requireString(value, field, { min = 1, max = 5000 } = {}) {
  const parsed = asString(value);
  if (!parsed) throw ApiError.badRequest(`${field} is required.`);
  if (parsed.length < min)
    throw ApiError.badRequest(`${field} must be at least ${min} characters.`);
  if (parsed.length > max)
    throw ApiError.badRequest(`${field} must be at most ${max} characters.`);
  return parsed;
}

function optionalString(value, field, { max = 5000 } = {}) {
  const parsed = asString(value);
  if (!parsed) return undefined;
  if (parsed.length > max)
    throw ApiError.badRequest(`${field} must be at most ${max} characters.`);
  return parsed;
}

function requireEmail(value) {
  const email = requireString(value, "Email").toLowerCase();
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!pattern.test(email)) throw ApiError.badRequest("Enter a valid email address.");
  return email;
}

function requirePassword(value) {
  const password = asString(value);
  if (!password || password.length < 6)
    throw ApiError.badRequest("Password must be at least 6 characters long.");
  return password;
}

function requirePhone(value) {
  const phone = requireString(value, "Phone number");
  const pattern = /^[0-9+\-\s()]{6,20}$/;
  if (!pattern.test(phone)) throw ApiError.badRequest("Enter a valid phone number.");
  return phone;
}

function optionalNumber(value, field, { min = -Infinity, max = Infinity } = {}) {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) throw ApiError.badRequest(`${field} must be a number.`);
  if (parsed < min || parsed > max)
    throw ApiError.badRequest(`${field} must be between ${min} and ${max}.`);
  return parsed;
}

function requireNumber(value, field, options = {}) {
  const parsed = optionalNumber(value, field, options);
  if (parsed === undefined) throw ApiError.badRequest(`${field} is required.`);
  return parsed;
}

function requireEnum(value, field, allowed) {
  const parsed = asString(value);
  if (!allowed.includes(parsed))
    throw ApiError.badRequest(`${field} must be one of: ${allowed.join(", ")}.`);
  return parsed;
}

function optionalBoolean(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  const normalized = asString(value).toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  throw ApiError.badRequest("Boolean value expected.");
}

/** Maps inspection / recommendation values to the canonical safety grade. */
function mapDecisionToGrade(decision) {
  const normalized = asString(decision).toLowerCase();
  if (normalized.includes("grade a") || normalized.includes("safe")) return ALLOWED_GRADES[0];
  if (normalized.includes("suspend")) return ALLOWED_GRADES[2];
  return ALLOWED_GRADES[1];
}

/**
 * Derives the public safety grade from a 0-100 hygiene score, unless an officer
 * explicitly overrides it (e.g. immediate suspension regardless of score).
 */
function gradeFromScore(score, override) {
  if (override) return mapDecisionToGrade(override);
  if (score >= 80) return ALLOWED_GRADES[0];
  if (score >= 60) return ALLOWED_GRADES[1];
  return ALLOWED_GRADES[2];
}

function assertValidGrade(value) {
  return requireEnum(value, "Safety status", ALLOWED_GRADES);
}

/** Escapes user text so it can be embedded in a RegExp / MongoDB $regex safely. */
function escapeRegex(value) {
  return String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isAuthoritySecretValid(code) {
  return asString(code) === config.authoritySecretCode;
}

module.exports = {
  ALLOWED_GRADES,
  asString,
  requireString,
  optionalString,
  requireEmail,
  requirePassword,
  requirePhone,
  requireNumber,
  optionalNumber,
  requireEnum,
  optionalBoolean,
  mapDecisionToGrade,
  gradeFromScore,
  assertValidGrade,
  escapeRegex,
  isAuthoritySecretValid,
};
