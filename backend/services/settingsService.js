const { Setting, SETTING_DEFAULTS } = require("../models");

const SETTING_KEYS = Object.keys(SETTING_DEFAULTS);

// Settings are read on hot paths (every write request checks maintenance mode),
// so they are cached briefly. Updates through this service refresh the cache
// immediately; the TTL only matters if another process edits the document.
const CACHE_TTL_MS = 5000;
let cache = null;
let cachedAt = 0;

function pick(doc) {
  return Object.fromEntries(SETTING_KEYS.map((key) => [key, doc?.[key] ?? SETTING_DEFAULTS[key]]));
}

/** Current settings, created with defaults on first read. */
async function getSettings() {
  if (cache && Date.now() - cachedAt < CACHE_TTL_MS) return cache;

  const doc = await Setting.findOneAndUpdate(
    { key: "global" },
    { $setOnInsert: { key: "global" } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  cache = pick(doc);
  cachedAt = Date.now();
  return cache;
}

/** Applies the known boolean keys from `patch`, ignoring anything else. */
async function updateSettings(patch, userId) {
  const update = { updated_by: userId };
  SETTING_KEYS.forEach((key) => {
    if (patch[key] !== undefined) update[key] = patch[key];
  });

  const doc = await Setting.findOneAndUpdate({ key: "global" }, { $set: update }, {
    upsert: true,
    returnDocument: "after",
    setDefaultsOnInsert: true,
  });

  cache = pick(doc);
  cachedAt = Date.now();
  return cache;
}

module.exports = { getSettings, updateSettings, SETTING_KEYS };
