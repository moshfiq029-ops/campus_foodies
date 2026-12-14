const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

/** Accepts "true"/"false", a hop count, or a named Express preset such as "loopback". */
function parseTrustProxy(value) {
  if (value === undefined || value === "") return "loopback";
  if (value === "true") return true;
  if (value === "false") return false;
  const hops = Number.parseInt(value, 10);
  return Number.isNaN(hops) ? value : hops;
}

const config = {
  env: process.env.NODE_ENV || "development",
  port: toInt(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campus_foodies",

  jwtSecret: process.env.JWT_SECRET || "campus_foodies_dev_secret_change_me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1d",

  // Secret code required to register Monitoring Team / Admin accounts.
  authoritySecretCode: process.env.AUTHORITY_SECRET_CODE || "UNI-AUTH-2026",

  // Express "trust proxy" setting. "loopback" trusts only a local reverse proxy
  // (e.g. the Vite dev proxy); set TRUST_PROXY=1 behind one hosted proxy so the
  // rate limiter sees real client IPs instead of the proxy's address.
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),

  // Brute-force protection for the unauthenticated auth endpoints.
  rateLimit: {
    windowMinutes: toInt(process.env.AUTH_RATE_LIMIT_WINDOW_MINUTES, 15),
    // Only failed sign-ins count, so normal use never hits this ceiling.
    loginMax: toInt(process.env.AUTH_RATE_LIMIT_LOGIN_MAX, 10),
    registerMax: toInt(process.env.AUTH_RATE_LIMIT_REGISTER_MAX, 20),
    authorityCheckMax: toInt(process.env.AUTH_RATE_LIMIT_AUTHORITY_MAX, 20),
    // Failed public ticket lookups per IP: makes guessing ticket codes impractical.
    trackMax: toInt(process.env.TRACK_RATE_LIMIT_MAX, 30),
  },

  // Comma separated list, e.g. "http://localhost:5173,http://localhost:5000"
  corsOrigins: (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  upload: {
    dir: path.join(__dirname, "..", "uploads"),
    publicPath: "/uploads",
    maxFileSizeMb: toInt(process.env.UPLOAD_MAX_FILE_SIZE_MB, 5),
    allowedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ],
      // Post media may include short clips; videos get a larger ceiling.
      maxVideoSizeMb: toInt(process.env.UPLOAD_MAX_VIDEO_SIZE_MB, 25),
      maxPostMediaFiles: toInt(process.env.UPLOAD_MAX_POST_MEDIA, 6),
      allowedVideoMimeTypes: [
        "video/mp4",
        "video/webm",
        "video/quicktime",
        "video/ogg",
      ],
  },

  chatbot: {
    // Optional external AI integration. When these are absent the chatbot
    // answers from the built-in rule engine over live database data.
    provider: process.env.CHATBOT_PROVIDER || "",
    apiUrl: process.env.CHATBOT_API_URL || "",
    apiKey: process.env.CHATBOT_API_KEY || "",
    model: process.env.CHATBOT_MODEL || "",
  },
};

config.chatbot.externalEnabled = Boolean(
  config.chatbot.apiUrl && config.chatbot.apiKey,
);

module.exports = config;
