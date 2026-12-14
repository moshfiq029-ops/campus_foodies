const mongoose = require("mongoose");
const config = require("./index");

mongoose.set("strictQuery", true);

async function connectDatabase() {
  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`[db] MongoDB connected -> ${mongoose.connection.name}`);
    return mongoose.connection;
  } catch (error) {
    console.error("[db] MongoDB connection error:", error.message);
    throw error;
  }
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

module.exports = { connectDatabase, disconnectDatabase };
