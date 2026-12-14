const fs = require("fs");
const multer = require("multer");
const ApiError = require("../utils/ApiError");
const config = require("../config");

function notFound(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist.`));
}

/* eslint-disable no-unused-vars */
function errorHandler(err, req, res, next) {
  // A failed request keeps none of its uploads: without this, a refused
  // ownership check or a validation error would leave orphan files on disk.
  const uploaded = [...(req.file ? [req.file] : []), ...(Array.isArray(req.files) ? req.files : [])];
  uploaded.forEach((file) => file.path && fs.promises.unlink(file.path).catch(() => {}));

  let status = err.statusCode || 500;
  let message = err.message || "Internal server error.";
  let details = err.details;

  if (err.name === "ValidationError") {
    status = 400;
    details = Object.values(err.errors).map((item) => item.message);
    message = "Validation failed.";
  } else if (err.name === "CastError") {
    status = 400;
    message = `Invalid value for ${err.path}.`;
  } else if (err.code === 11000) {
    status = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.length
      ? `A record with this ${fields.join(", ")} already exists.`
      : "Duplicate record.";
  } else if (err instanceof multer.MulterError) {
    status = 400;
      // Post media uses the larger video ceiling; other endpoints are image-only.
      // Covers both POST /restaurants/:id/posts and PATCH /posts/:id.
      const mediaUpload = /\/posts(\/|\?|$)/.test(req.originalUrl || "");
      const limitMb = mediaUpload ? config.upload.maxVideoSizeMb : config.upload.maxFileSizeMb;
      const noun = mediaUpload ? "Media file" : "Image";
    message =
      err.code === "LIMIT_FILE_SIZE"
          ? `${noun} is too large. Maximum size is ${limitMb} MB.`
        : err.message;
  }

  if (status >= 500) {
    console.error("[error]", err);
    if (process.env.NODE_ENV === "production") message = "Internal server error.";
  }

  res.status(status).json({ success: false, message, details });
}

module.exports = { notFound, errorHandler };