const app = require("./app");
const config = require("./config");
const { connectDatabase, disconnectDatabase } = require("./config/db");

async function start() {
  await connectDatabase();

  const server = app.listen(config.port, () => {
    console.log(`[api] Campus Foodies running on http://localhost:${config.port} (${config.env})`);
    console.log(`[api] CORS origins: ${config.corsOrigins.join(", ") || "any"}`);
    console.log(
      `[api] Chatbot: ${config.chatbot.externalEnabled ? "external provider enabled" : "built-in assistant"}`,
    );
  });

  const shutdown = async (signal) => {
    console.log(`\n[api] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    // Force exit if connections hang.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  ["SIGINT", "SIGTERM"].forEach((signal) => process.on(signal, () => shutdown(signal)));
}

start().catch((error) => {
  console.error("[api] Failed to start:", error.message);
  process.exit(1);
});