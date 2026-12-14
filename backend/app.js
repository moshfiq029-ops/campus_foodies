const path = require("path");
const cors = require("cors");
const express = require("express");
const config = require("./config");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middleware/error");
const { maintenanceGuard } = require("./middleware/maintenance");

const app = express();

app.disable("x-powered-by");
// Never `true`: that would let any client spoof X-Forwarded-For and dodge the
// auth rate limiter. See TRUST_PROXY in config/index.js.
app.set("trust proxy", config.trustProxy);

/**
 * CORS is scoped to the API surface only. Applying it to the built client's own
 * static assets would turn a rejected origin into a 500 on index.html's <script>
 * and <link> tags, breaking the page before React ever mounts.
 *
 * The server's own origin is always accepted, which is what makes the
 * single-service deployment (Express serving both the SPA and /api) work.
 */
const corsDelegate = (req, callback) => {
  const selfOrigin = `${req.protocol}://${req.get("host")}`;

  callback(null, {
    origin: (origin, done) => {
      if (!origin || config.corsOrigins.includes(origin) || origin === selfOrigin) {
        return done(null, true);
      }
      // Deny by omitting the Access-Control-Allow-Origin header rather than
      // throwing, so a disallowed caller gets a clean response instead of a 500.
      return done(null, false);
    },
    credentials: true,
  });
};

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Uploaded images (complaint evidence, restaurant photos, menu photos).
app.use(
  config.upload.publicPath,
  express.static(config.upload.dir, {
    maxAge: "7d",
    fallthrough: true,
    // Uploads are only ever images and videos: never sniff them as anything
    // else, and give any document a sandbox with no script or network access.
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    },
  }),
);

// Serve the built React client in production (single-service deployment).
// `index: false` keeps directory requests flowing to the SPA fallback below.
const clientDist = path.join(__dirname, "..", "frontend", "dist");
if (config.env === "production") {
  app.use(express.static(clientDist, { index: false }));
}

// Everything under /api is cross-origin-capable; nothing else is.
app.use("/api", config.corsOrigins.length ? cors(corsDelegate) : cors());

// Admin "maintenance mode" pauses writes for everyone but administrators.
app.use("/api", maintenanceGuard);

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      service: "Campus Foodies API",
      version: "1.0.0",
      environment: config.env,
      timestamp: new Date().toISOString(),
    },
  });
});

app.use("/api/auth", routes.authRoutes);
app.use("/api/restaurants", routes.restaurantRoutes);
app.use("/api/menu", routes.menuRoutes);
app.use("/api/complaints", routes.complaintRoutes);
app.use("/api/inspections", routes.inspectionRoutes);
app.use("/api/admin", routes.adminRoutes);
app.use("/api/dashboard", routes.dashboardRoutes);
app.use("/api/chatbot", routes.chatbotRoutes);
app.use("/api/notifications", routes.notificationRoutes);
// Reviews, offers, suppliers, evidence and photo moderation share one router.
app.use("/api", routes.resourceRoutes);

// Anything else under /api is a genuinely unknown endpoint: a JSON 404, never
// the SPA's index.html and never an auth error.
app.use("/api", notFound);

// Everything not handled above is a client route in the single-service
// deployment, so fall back to index.html and let React Router resolve it.
if (config.env === "production") {
  app.get(/^\/(?!api|uploads).*/, (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;