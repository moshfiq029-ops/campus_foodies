const path = require("path");
const fs = require("fs");
const multer = require("multer");
const config = require("../config");
const ApiError = require("./ApiError");

if (!fs.existsSync(config.upload.dir)) {
  fs.mkdirSync(config.upload.dir, { recursive: true });
}

/*
 * The stored extension comes from the validated MIME type, never from the
 * client's file name: "evil.html" sent as image/png is saved as ".png", so
 * /uploads can never serve an uploaded page or script.
 */
const EXTENSION_FOR = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/ogg": ".ogv",
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.upload.dir),
  filename: (req, file, cb) => {
    const ext = EXTENSION_FOR[file.mimetype] || ".bin";
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});

/*
 * Magic-number check: the declared MIME type is client-controlled, so each
 * stored file's first bytes must match it before any handler sees the file.
 */
const startsWith = (buf, bytes, offset = 0) => bytes.every((byte, i) => buf[offset + i] === byte);
const ascii = (text) => [...text].map((ch) => ch.charCodeAt(0));
const SIGNATURES = {
  "image/jpeg": (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  "image/png": (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  "image/gif": (b) => startsWith(b, ascii("GIF87a")) || startsWith(b, ascii("GIF89a")),
  "image/webp": (b) => startsWith(b, ascii("RIFF")) && startsWith(b, ascii("WEBP"), 8),
  "video/mp4": (b) => startsWith(b, ascii("ftyp"), 4),
  "video/quicktime": (b) =>
    ["ftyp", "moov", "mdat", "wide", "free", "skip"].some((box) => startsWith(b, ascii(box), 4)),
  "video/webm": (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]),
  "video/ogg": (b) => startsWith(b, ascii("OggS")),
};

async function contentMatchesType(file) {
  const check = SIGNATURES[file.mimetype];
  if (!check) return false;
  const handle = await fs.promises.open(file.path, "r");
  try {
    const buffer = Buffer.alloc(16);
    await handle.read(buffer, 0, 16, 0);
    return check(buffer);
  } finally {
    await handle.close();
  }
}

/** Runs after multer: rejects the request (and deletes every file) if any upload is disguised. */
async function verifyUploadedFiles(req, res, next) {
  const files = [...(req.file ? [req.file] : []), ...(Array.isArray(req.files) ? req.files : [])];
  try {
    for (const file of files) {
      if (!(await contentMatchesType(file))) {
        files.forEach((item) => fs.promises.unlink(item.path).catch(() => {}));
        return next(
          ApiError.badRequest(`"${file.originalname}" is not a valid ${file.mimetype} file.`),
        );
      }
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

/** Every route keeps calling .single()/.array(); each now also verifies file contents. */
const withVerification = (instance) => ({
  single: (field) => [instance.single(field), verifyUploadedFiles],
  array: (field, max) => [instance.array(field, max), verifyUploadedFiles],
});

const isImage = (mimetype) => config.upload.allowedMimeTypes.includes(mimetype);
const isVideo = (mimetype) => config.upload.allowedVideoMimeTypes.includes(mimetype);

const imageUploader = multer({
  storage,
  limits: { fileSize: config.upload.maxFileSizeMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!isImage(file.mimetype)) {
      return cb(
        ApiError.badRequest(
          `Unsupported image type. Allowed: ${config.upload.allowedMimeTypes.join(", ")}.`,
        ),
      );
    }
    return cb(null, true);
  },
});

/**
 * Post media accepts images and short videos. The per-file ceiling is the
 * larger of the two limits because multer only supports one fileSize value;
 * images are re-checked individually after upload.
 */
const mediaUploader = multer({
  storage,
  limits: { fileSize: config.upload.maxVideoSizeMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (isImage(file.mimetype) || isVideo(file.mimetype)) return cb(null, true);
    return cb(
      ApiError.badRequest(
        `Unsupported file type. Allowed images: ${config.upload.allowedMimeTypes.join(", ")}. Allowed videos: ${config.upload.allowedVideoMimeTypes.join(", ")}.`,
      ),
    );
  },
});

const upload = withVerification(imageUploader);
const uploadMedia = withVerification(mediaUploader);

/** Public URL for an uploaded file, or undefined when no file was sent. */
function fileUrl(file) {
  return file ? `${config.upload.publicPath}/${file.filename}` : undefined;
}

/** Maps a multer file array to Post.media entries, enforcing per-type size caps. */
function toMediaEntries(files = []) {
  return files.map((file) => {
    const type = isVideo(file.mimetype) ? "video" : "image";
    const capMb = type === "video" ? config.upload.maxVideoSizeMb : config.upload.maxFileSizeMb;
    if (file.size > capMb * 1024 * 1024) {
      throw ApiError.badRequest(`"${file.originalname}" exceeds the ${capMb} MB ${type} limit.`);
    }
    return {
      url: fileUrl(file),
      type,
      original_name: file.originalname,
    };
  });
}

/** Removes every stored file belonging to the given media entries. */
function removeMediaFiles(media = []) {
  media.forEach((entry) => removeUploadedFile(entry?.url));
}

/** Deletes an uploaded file from disk, ignoring missing files. */
function removeUploadedFile(url) {
  if (!url || !url.startsWith(config.upload.publicPath)) return;
  const filename = path.basename(url);
  const target = path.join(config.upload.dir, filename);
  fs.promises.unlink(target).catch(() => {});
}

module.exports = {
  upload,
  uploadMedia,
  fileUrl,
  toMediaEntries,
  removeMediaFiles,
  removeUploadedFile,
};
