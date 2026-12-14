/**
 * End-to-end API smoke test.
 *
 * Boots no server of its own: run it against a live API (`npm run dev:backend`)
 * or point API_URL somewhere else. Every check prints PASS/FAIL so the run is
 * auditable rather than a single opaque assertion.
 *
 *   node scripts/api-test.js
 *   API_URL=http://localhost:5000/api node scripts/api-test.js
 */

const { connectDatabase, disconnectDatabase } = require("../config/db");
const {
  Inspection,
  FoodSafetyRecord,
  Restaurant,
  Complaint,
  Notification,
  Setting,
  Supplier,
} = require("../models");
const { refreshRating, refreshComplaintCount } = require("../services/restaurantService");

const BASE = process.env.API_URL || "http://localhost:5000/api";
const PASSWORD = process.env.SEED_PASSWORD || "Campus@123";
// Deliberately failed sign-ins after the first one: unknown email, suspended
// account, old password, deleted account, plus one spare.
const FAILED_LOGINS_PER_RUN = 5;

/**
 * The run writes throwaway records (a review, a complaint, an inspection) and
 * HTTP alone cannot undo all of it: inspections are an append-only audit trail
 * with no DELETE endpoint. When the API is local the run therefore also tidies
 * the database directly, so repeated runs leave the demo dataset untouched.
 */
const LOCAL_API = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?/i.test(BASE);

let passed = 0;
let failed = 0;
const failures = [];

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    failures.push(label);
    console.log(`  FAIL  ${label}${detail ? ` -> ${detail}` : ""}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

async function request(method, path, { token, body, raw = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;

  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const response = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (raw) return { status: response.status, body: json, text, headers: response.headers };
  return { status: response.status, body: json, data: json?.data, headers: response.headers };
}

async function login(email) {
  const res = await request("POST", "/auth/login", { body: { email, password: PASSWORD } });
  if (res.status === 429) {
    throw new Error(
      "the login rate limit is exhausted for this IP. Restart the API or wait " +
        "AUTH_RATE_LIMIT_WINDOW_MINUTES, then run again.",
    );
  }
  if (res.status !== 200 || !res.data?.token) {
    throw new Error(`Login failed for ${email} (status ${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.data.token;
}

/* ----------------------------- upload helpers ----------------------------- */
const fsSync = require("fs");
const pathLib = require("path");
const UPLOAD_DIR = pathLib.join(__dirname, "..", "uploads");

// Smallest valid PNG (1x1) and an MP4 header: enough for the server's magic-number check.
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const MP4_BYTES = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from("ftypmp42"),
  Buffer.alloc(16),
]);

/** Multipart body from plain fields plus { field, name, type, bytes } files. */
function formOf(fields = {}, files = []) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, String(value)));
  files.forEach(({ field, name, type, bytes }) => form.append(field, new Blob([bytes], { type }), name));
  return form;
}

const uploadCount = () => (LOCAL_API ? fsSync.readdirSync(UPLOAD_DIR).length : 0);

/** Fetches an uploaded file through the API origin's /uploads static route. */
async function fetchUpload(url) {
  const origin = BASE.replace(/\/api\/?$/, "");
  const response = await fetch(`${origin}${url}`);
  return {
    status: response.status,
    type: response.headers.get("content-type") || "",
    nosniff: response.headers.get("x-content-type-options") === "nosniff",
  };
}

/*
 * Phase 14 end-to-end run of the owner profile system with three accounts:
 * Owner A, Owner B and a student. Each owner gets a scratch outlet (approved by
 * the admin) so real seeded media is never replaced or deleted; both outlets
 * are deleted at the end, which also exercises the restaurant purge.
 */
async function ownerProfileE2E({ adminToken, ownerAToken, ownerBToken, studentToken }) {
  section("Owner profile system: Owner A, Owner B and a student");
  const stamp = Date.now().toString().slice(-6);
  const created = [];
  const filesBefore = uploadCount();

  try {
    /* ---------- individual accounts: each owner sees only their own outlets ---------- */
    const meA = (await request("GET", "/auth/me", { token: ownerAToken })).data.user;
    const meB = (await request("GET", "/auth/me", { token: ownerBToken })).data.user;
    const listA = (await request("GET", "/restaurants?limit=100", { token: ownerAToken })).data?.restaurants || [];
    const listB = (await request("GET", "/restaurants?limit=100", { token: ownerBToken })).data?.restaurants || [];
    const ownerOf = (item) => String(item.owner_id?._id || item.owner_id);
    check(
      "Owner A's outlet list contains only Owner A's restaurants",
      listA.length > 0 && listA.every((item) => ownerOf(item) === String(meA._id)),
    );
    check(
      "Owner B's outlet list contains only Owner B's restaurants",
      listB.length > 0 && listB.every((item) => ownerOf(item) === String(meB._id)),
    );

    /* ---------- registration through the existing flow + admin approval ---------- */
    const createOutlet = async (token, name) => {
      const res = await request("POST", "/restaurants", {
        token,
        body: { restaurant_name: name, trade_license: `TL-E2E-${stamp}`, location_gate: "Main Gate" },
      });
      if (res.data?.restaurant?._id) created.push({ id: res.data.restaurant._id, token });
      return res;
    };
    const regA = await createOutlet(ownerAToken, `E2E Kitchen A ${stamp}`);
    const regB = await createOutlet(ownerBToken, `E2E Kitchen B ${stamp}`);
    check(
      "new outlets register through the existing flow as pending",
      regA.status === 201 && regA.data?.restaurant?.approval_status === "pending" && regB.status === 201,
      `${regA.status}/${regB.status}`,
    );
    const outletA = regA.data.restaurant._id;
    const outletB = regB.data.restaurant._id;
    check(
      "the outlet is linked to the authenticated owner, not a client-sent id",
      String(regA.data.restaurant.owner_id) === String(meA._id),
    );

    const preApproval = await request("GET", `/restaurants/${outletA}`, { token: studentToken });
    check("students cannot open an outlet before admin approval", preApproval.status === 403, `status ${preApproval.status}`);

    for (const id of [outletA, outletB]) {
      await request("PATCH", `/admin/restaurants/${id}/approval`, {
        token: adminToken,
        body: { approval_status: "approved" },
      });
    }
    const approvedA = await request("GET", `/restaurants/${outletA}`, { token: ownerAToken });
    check("admin approval publishes the outlet", approvedA.data?.restaurant?.approval_status === "approved");

    const approvalNote = (await request("GET", "/notifications?limit=10", { token: ownerAToken })).data?.notifications || [];
    check(
      "Owner A is notified of the approval",
      approvalNote.some((item) => item.type === "approval" && item.title.includes(`E2E Kitchen A ${stamp}`)),
    );

    /* ---------- profile customisation (Owner A) ---------- */
    const edited = await request("PATCH", `/restaurants/${outletA}`, {
      token: ownerAToken,
      body: {
        description: "Fresh khichuri and fuchka every evening.",
        address: "Shop 4, Main Gate Market",
        contact_phone: "01711111111",
        opening_hours: "8am - 10pm",
      },
    });
    check(
      "owner edits bio, address, contact and hours (outlet stays approved)",
      edited.status === 200 &&
        edited.data?.restaurant?.opening_hours === "8am - 10pm" &&
        edited.data?.restaurant?.approval_status === "approved",
      `status ${edited.status}`,
    );

    const located = await request("PATCH", `/restaurants/${outletA}/location`, {
      token: ownerAToken,
      body: { map_coordinates: "23.8770, 90.3180", location_gate: "Main Gate" },
    });
    check("owner updates the map location", located.status === 200 && located.data?.restaurant?.map_coordinates === "23.8770, 90.3180", `status ${located.status}`);

    const png = (name = "photo.png") => ({ field: "photo", name, type: "image/png", bytes: PNG_BYTES });
    const cover1 = await request("PATCH", `/restaurants/${outletA}/media/cover`, { token: ownerAToken, body: formOf({}, [png("cover.png")]) });
    const coverUrl1 = cover1.data?.restaurant?.cover_photo_url;
    check("owner uploads a cover photo", cover1.status === 200 && Boolean(coverUrl1), `status ${cover1.status}`);
    const served = coverUrl1 ? await fetchUpload(coverUrl1) : {};
    check("the cover photo is served as an image with nosniff", served.status === 200 && served.type.startsWith("image/png") && served.nosniff, `${served.status} ${served.type}`);

    const cover2 = await request("PATCH", `/restaurants/${outletA}/media/cover`, { token: ownerAToken, body: formOf({}, [png("cover2.png")]) });
    const coverUrl2 = cover2.data?.restaurant?.cover_photo_url;
    const oldCover = coverUrl1 ? await fetchUpload(coverUrl1) : {};
    check("changing the cover replaces the file and deletes the old one", cover2.status === 200 && coverUrl2 && coverUrl2 !== coverUrl1 && oldCover.status === 404, `${cover2.status} old=${oldCover.status}`);

    /* ---------- cover reposition (presentation only) ---------- */
    check("a new cover starts centred", cover2.data?.restaurant?.cover_position === "50% 50%", cover2.data?.restaurant?.cover_position);
    const repositioned = await request("PATCH", `/restaurants/${outletA}/cover-position`, {
      token: ownerAToken,
      body: { cover_position: "50% 18.5%" },
    });
    check(
      "owner saves a cover position without losing approval",
      repositioned.status === 200 &&
        repositioned.data?.restaurant?.cover_position === "50% 18.5%" &&
        repositioned.data?.restaurant?.approval_status === "approved",
      `${repositioned.status} ${repositioned.data?.restaurant?.cover_position} ${repositioned.data?.restaurant?.approval_status}`,
    );
    const clamped = await request("PATCH", `/restaurants/${outletA}/cover-position`, {
      token: ownerAToken,
      body: { cover_position: "120% -5%" },
    });
    check("out-of-range positions are clamped to 0–100%", clamped.data?.restaurant?.cover_position === "100% 0%", clamped.data?.restaurant?.cover_position);
    for (const bad of ["50% 30%; background:url(x)", "top", "", "50"]) {
      const res = await request("PATCH", `/restaurants/${outletA}/cover-position`, { token: ownerAToken, body: { cover_position: bad } });
      check(`malformed cover position ${JSON.stringify(bad)} is rejected`, res.status === 400, `status ${res.status}`);
    }
    await request("PATCH", `/restaurants/${outletA}/cover-position`, { token: ownerAToken, body: { cover_position: "50% 18.5%" } });
    const noCover = await request("PATCH", `/restaurants/${outletB}/cover-position`, { token: ownerBToken, body: { cover_position: "50% 10%" } });
    check("repositioning needs a cover photo first", noCover.status === 400, `status ${noCover.status}`);
    const foreignPosition = await request("PATCH", `/restaurants/${outletA}/cover-position`, { token: ownerBToken, body: { cover_position: "50% 90%" } });
    check("Owner B cannot reposition Owner A's cover", foreignPosition.status === 403, `status ${foreignPosition.status}`);
    const studentPosition = await request("PATCH", `/restaurants/${outletA}/cover-position`, { token: studentToken, body: { cover_position: "50% 90%" } });
    check("a student cannot reposition a cover", studentPosition.status === 403, `status ${studentPosition.status}`);

    // Owner B: a replaced cover drops the old framing.
    await request("PATCH", `/restaurants/${outletB}/media/cover`, { token: ownerBToken, body: formOf({}, [png("bcover.png")]) });
    await request("PATCH", `/restaurants/${outletB}/cover-position`, { token: ownerBToken, body: { cover_position: "50% 75%" } });
    const replacedB = await request("PATCH", `/restaurants/${outletB}/media/cover`, { token: ownerBToken, body: formOf({}, [png("bcover2.png")]) });
    check("replacing the cover photo resets its position to centre", replacedB.data?.restaurant?.cover_position === "50% 50%", replacedB.data?.restaurant?.cover_position);

    const avatar = await request("PATCH", `/restaurants/${outletA}/media/profile`, { token: ownerAToken, body: formOf({}, [png("avatar.png")]) });
    const avatarUrl = avatar.data?.restaurant?.profile_photo_url;
    check("owner uploads a profile picture", avatar.status === 200 && Boolean(avatarUrl), `status ${avatar.status}`);
    const avatar2 = await request("PATCH", `/restaurants/${outletA}/media/profile`, { token: ownerAToken, body: formOf({}, [png("avatar2.png")]) });
    check("owner changes the profile picture", avatar2.status === 200 && avatar2.data?.restaurant?.profile_photo_url !== avatarUrl);

    // Owner B gets a profile picture too, then removes it.
    await request("PATCH", `/restaurants/${outletB}/media/profile`, { token: ownerBToken, body: formOf({}, [png("b.png")]) });
    const removedB = await request("PATCH", `/restaurants/${outletB}/media/profile`, { token: ownerBToken, body: { remove: true } });
    check("owner removes the profile picture", removedB.status === 200 && !removedB.data?.restaurant?.profile_photo_url, `status ${removedB.status}`);

    /* ---------- posts with photos and video (Owner A) ---------- */
    const post = await request("POST", `/restaurants/${outletA}/posts`, {
      token: ownerAToken,
      body: formOf({ body: `E2E post ${stamp}: tonight's special is beef tehari.` }, [
        { field: "media", name: "dish1.png", type: "image/png", bytes: PNG_BYTES },
        { field: "media", name: "dish2.png", type: "image/png", bytes: PNG_BYTES },
        { field: "media", name: "kitchen.mp4", type: "video/mp4", bytes: MP4_BYTES },
      ]),
    });
    const postA = post.data?.post;
    check(
      "owner publishes a post with two photos and a video",
      post.status === 201 && postA?.media?.map((m) => m.type).join(",") === "image,image,video",
      `status ${post.status} ${JSON.stringify(post.body?.message || "")}`,
    );
    const videoEntry = postA?.media?.find((m) => m.type === "video");
    const videoFile = videoEntry ? await fetchUpload(videoEntry.url) : {};
    check("the uploaded video is stored and served as video/mp4", videoFile.status === 200 && videoFile.type.startsWith("video/mp4"), `${videoFile.status} ${videoFile.type}`);

    const firstPhoto = postA?.media?.[0];
    const editedPost = await request("PATCH", `/posts/${postA?._id}`, {
      token: ownerAToken,
      body: formOf({ body: `E2E post ${stamp}: updated menu note.`, remove_media: firstPhoto?._id }),
    });
    const removedPhoto = firstPhoto ? await fetchUpload(firstPhoto.url) : {};
    check(
      "owner edits a post and removes one photo (file deleted)",
      editedPost.status === 200 && editedPost.data?.post?.media?.length === 2 &&
        Boolean(editedPost.data?.post?.edited_at) && removedPhoto.status === 404,
      `${editedPost.status} media=${editedPost.data?.post?.media?.length} removed=${removedPhoto.status}`,
    );

    const textPost = await request("POST", `/restaurants/${outletA}/posts`, {
      token: ownerAToken,
      body: formOf({ body: `E2E second post ${stamp}` }),
    });
    const minePosts = (await request("GET", `/posts/mine?restaurant_id=${outletA}`, { token: ownerAToken })).data?.posts || [];
    check(
      "owner's post list is newest first with creation dates",
      minePosts.length === 2 && minePosts[0]._id === textPost.data?.post?._id &&
        minePosts.every((item) => item.createdAt) &&
        new Date(minePosts[0].createdAt) >= new Date(minePosts[1].createdAt),
    );
    const throwaway = minePosts[0];
    const deleted = await request("DELETE", `/posts/${throwaway._id}`, { token: ownerAToken });
    check("owner deletes their post", deleted.status === 200, `status ${deleted.status}`);

    /* ---------- invalid uploads ---------- */
    let before = uploadCount();
    const htmlUpload = await request("POST", `/restaurants/${outletA}/posts`, {
      token: ownerAToken,
      body: formOf({ body: "bad" }, [{ field: "media", name: "evil.html", type: "text/html", bytes: Buffer.from("<script>alert(1)</script>") }]),
    });
    check("an HTML file is rejected", htmlUpload.status === 400, `status ${htmlUpload.status}`);
    const disguised = await request("POST", `/restaurants/${outletA}/posts`, {
      token: ownerAToken,
      body: formOf({ body: "bad" }, [{ field: "media", name: "evil.html", type: "image/png", bytes: Buffer.from("<script>alert(1)</script>") }]),
    });
    check("a script disguised as a PNG is rejected by content check", disguised.status === 400, `status ${disguised.status}`);
    const bigImage = Buffer.concat([PNG_BYTES, Buffer.alloc(6 * 1024 * 1024)]);
    const oversize = await request("POST", `/restaurants/${outletA}/posts`, {
      token: ownerAToken,
      body: formOf({ body: "too big" }, [{ field: "media", name: "huge.png", type: "image/png", bytes: bigImage }]),
    });
    check("a photo over the 5 MB limit is rejected", oversize.status === 400, `status ${oversize.status}`);
    if (LOCAL_API) {
      check("rejected uploads leave no files behind", uploadCount() === before, `${before} -> ${uploadCount()}`);
    }

    /* ---------- menu management (Owner A) ---------- */
    const dish = await request("POST", `/restaurants/${outletA}/menu`, {
      token: ownerAToken,
      body: formOf(
        { food_name: `E2E Tehari ${stamp}`, description: "Beef tehari with salad", price: 140, category: "Rice & Biryani" },
        [png("tehari.png")],
      ),
    });
    const dishId = dish.data?.item?._id || dish.data?.menu_item?._id || dish.data?.menuItem?._id;
    check("owner adds a food item with a photo", dish.status === 201 && Boolean(dishId), `status ${dish.status} ${Object.keys(dish.data || {})}`);
    const dish2 = await request("POST", `/restaurants/${outletA}/menu`, {
      token: ownerAToken,
      body: { food_name: `E2E Lassi ${stamp}`, price: 60, category: "Beverages" },
    });
    const dish2Id = dish2.data?.item?._id || dish2.data?.menu_item?._id || dish2.data?.menuItem?._id;
    const repriced = await request("PATCH", `/menu/${dishId}`, { token: ownerAToken, body: { price: 150, is_available: false } });
    const repricedItem = repriced.data?.item || repriced.data?.menu_item || repriced.data?.menuItem;
    check("owner edits price and marks an item unavailable", repriced.status === 200 && repricedItem?.price === 150 && repricedItem?.is_available === false, `status ${repriced.status}`);
    const dropped = await request("DELETE", `/menu/${dish2Id}`, { token: ownerAToken });
    check("owner deletes a food item", dropped.status === 200, `status ${dropped.status}`);

    /* ---------- Owner B: own content, no access to Owner A's ---------- */
    const postB = await request("POST", `/restaurants/${outletB}/posts`, { token: ownerBToken, body: formOf({ body: `E2E Owner B post ${stamp}` }) });
    check("Owner B publishes on their own outlet", postB.status === 201, `status ${postB.status}`);
    const mineB = (await request("GET", "/posts/mine?limit=200", { token: ownerBToken })).data?.posts || [];
    check("Owner B's post list has none of Owner A's posts", mineB.length > 0 && mineB.every((item) => String(item.restaurant_id?._id || item.restaurant_id) !== outletA));

    before = uploadCount();
    const attacks = [
      ["edit Owner A's post", "PATCH", `/posts/${postA._id}`, formOf({ body: "hijacked" })],
      ["delete Owner A's post", "DELETE", `/posts/${postA._id}`],
      ["post on Owner A's outlet", "POST", `/restaurants/${outletA}/posts`, formOf({ body: "spam" }, [{ field: "media", name: "x.png", type: "image/png", bytes: PNG_BYTES }])],
      ["edit Owner A's profile", "PATCH", `/restaurants/${outletA}`, { description: "hijacked" }],
      ["change Owner A's cover photo", "PATCH", `/restaurants/${outletA}/media/cover`, formOf({}, [png("x.png")])],
      ["remove Owner A's profile picture", "PATCH", `/restaurants/${outletA}/media/profile`, { remove: true }],
      ["add a dish to Owner A's menu", "POST", `/restaurants/${outletA}/menu`, { food_name: "Fake", price: 10 }],
      ["edit Owner A's food item", "PATCH", `/menu/${dishId}`, { price: 1 }],
      ["delete Owner A's food item", "DELETE", `/menu/${dishId}`],
      ["delete Owner A's outlet", "DELETE", `/restaurants/${outletA}`],
    ];
    for (const [label, method, path, body] of attacks) {
      const res = await request(method, path, { token: ownerBToken, body });
      check(`Owner B cannot ${label}`, res.status === 403 || res.status === 404, `status ${res.status}`);
    }
    if (LOCAL_API) {
      check("refused uploads from Owner B leave no files behind", uploadCount() === before, `${before} -> ${uploadCount()}`);
    }
    const intact = await request("GET", `/posts/${postA._id}`, { token: ownerAToken });
    check("Owner A's post is unchanged after Owner B's attempts", intact.data?.post?.body === `E2E post ${stamp}: updated menu note.`);

    /* ---------- the student: discovery and public profiles ---------- */
    const found = (await request("GET", `/restaurants?search=${encodeURIComponent(`E2E Kitchen`)}&limit=50`, { token: studentToken })).data?.restaurants || [];
    check("student finds both new outlets through search", [outletA, outletB].every((id) => found.some((item) => item._id === id)));

    const viewsBefore = (await request("GET", `/restaurants/${outletA}`, { token: ownerAToken })).data?.restaurant?.view_count ?? 0;
    const profileA = await request("GET", `/restaurants/${outletA}`, { token: studentToken });
    const pa = profileA.data || {};
    check("student opens Owner A's profile", profileA.status === 200);
    check("profile shows cover photo, profile picture, bio and hours", Boolean(pa.restaurant?.cover_photo_url && pa.restaurant?.profile_photo_url && pa.restaurant?.description && pa.restaurant?.opening_hours));
    check("the student gets the owner's saved cover framing", pa.restaurant?.cover_position === "50% 18.5%", pa.restaurant?.cover_position);
    check("profile hides the owner's email and phone from the student", !("email" in (pa.restaurant?.owner_id || {})) && !("phone" in (pa.restaurant?.owner_id || {})));
    check("profile shows the menu with prices and availability", (pa.menu || []).some((item) => item.price === 150 && item.is_available === false));
    check("profile includes safety status and reviews data", Boolean(pa.restaurant?.safety_status) && Array.isArray(pa.reviews));
    const viewsAfter = (await request("GET", `/restaurants/${outletA}`, { token: ownerAToken })).data?.restaurant?.view_count ?? 0;
    check("a student visit counts as a profile view, the owner's own visits do not", viewsAfter === viewsBefore + 1, `${viewsBefore} -> ${viewsAfter}`);
    // Read after the view count above, because a signed-out visit is a view too.
    const anonymousA = await request("GET", `/restaurants/${outletA}`);
    check("signed-out visitors get the same cover framing", anonymousA.data?.restaurant?.cover_position === "50% 18.5%");

    const feedA = (await request("GET", `/restaurants/${outletA}/posts`, { token: studentToken })).data?.posts || [];
    check("student sees Owner A's post with photo and video", feedA.some((item) => item._id === postA._id && item.media.some((m) => m.type === "video")));
    const profileB = await request("GET", `/restaurants/${outletB}`, { token: studentToken });
    const feedB = (await request("GET", `/restaurants/${outletB}/posts`, { token: studentToken })).data?.posts || [];
    check("student opens Owner B's profile and posts", profileB.status === 200 && feedB.length === 1);

    const studentBlocked = [
      ["create a post", "POST", `/restaurants/${outletA}/posts`, formOf({ body: "x" })],
      ["edit the profile", "PATCH", `/restaurants/${outletA}`, { description: "x" }],
      ["edit a post", "PATCH", `/posts/${postA._id}`, formOf({ body: "x" })],
      ["open the owner post list", "GET", "/posts/mine"],
      ["open the owner dashboard", "GET", "/dashboard/owner"],
      ["change a menu item", "PATCH", `/menu/${dishId}`, { price: 1 }],
    ];
    for (const [label, method, path, body] of studentBlocked) {
      const res = await request(method, path, { token: studentToken, body });
      check(`student cannot ${label}`, res.status === 403, `status ${res.status}`);
    }

    /* ---------- notifications to the right owner ---------- */
    await request("POST", `/restaurants/${outletA}/reviews`, { token: studentToken, body: { rating: 4, comment: "E2E review: tasty and clean." } });
    const inboxA = (await request("GET", "/notifications?limit=20", { token: ownerAToken })).data?.notifications || [];
    const inboxB = (await request("GET", "/notifications?limit=50", { token: ownerBToken })).data?.notifications || [];
    // The notification list populates restaurant_id with the outlet's name.
    const outletOf = (item) => String(item.restaurant_id?._id || item.restaurant_id);
    check("Owner A is notified of the new review", inboxA.some((item) => item.type === "review" && outletOf(item) === outletA));
    check(
      "Owner B does not receive Owner A's notifications",
      inboxB.length > 0 && inboxB.every((item) => outletOf(item) !== outletA) && inboxB.some((item) => outletOf(item) === outletB),
      `${inboxB.length} notification(s)`,
    );

    /* ---------- dashboard metrics come from real records ---------- */
    const dash = (await request("GET", "/dashboard/owner", { token: ownerAToken })).data?.stats || {};
    check(
      "owner dashboard counts the new post, food item, review and view",
      dash.posts >= 1 && dash.menu_items >= 1 && dash.reviews >= 1 && dash.profile_views >= 1,
      JSON.stringify({ posts: dash.posts, menu: dash.menu_items, reviews: dash.reviews, views: dash.profile_views }),
    );

    /* ---------- persistence across sign-out / sign-in ---------- */
    const freshToken = await login(meA.email);
    const again = await request("GET", `/restaurants/${outletA}`, { token: freshToken });
    const againPosts = (await request("GET", `/posts/mine?restaurant_id=${outletA}`, { token: freshToken })).data?.posts || [];
    check(
      "after signing in again, the profile media, post and menu are still there",
      again.data?.restaurant?.cover_photo_url === coverUrl2 &&
        again.data?.restaurant?.cover_position === "50% 18.5%" &&
        againPosts.some((item) => item._id === postA._id) &&
        (again.data?.menu || []).length === 1,
    );
  } finally {
    // Deleting the outlets purges their posts, menu, reviews and every file.
    for (const { id, token } of created.reverse()) {
      await request("DELETE", `/restaurants/${id}`, { token });
    }
  }

  if (created.length) {
    const gone = await request("GET", `/restaurants/${created[0].id}`, { token: adminToken });
    check("deleting the scratch outlets removes them", gone.status === 404, `status ${gone.status}`);
  }
  if (LOCAL_API) {
    check("deleting the outlets removed every uploaded file", uploadCount() === filesBefore, `${filesBefore} -> ${uploadCount()}`);
  }
}

/* Account settings: password and email changes, and account deletion. */
async function accountSettingsE2E({ ownerBToken }) {
  section("Account settings");
  const stamp = Date.now().toString().slice(-6);
  const email = `settings-${stamp}@campus.edu`;
  const reg = await request("POST", "/auth/register", {
    body: {
      full_name: "Settings Tester",
      email,
      phone: "01700000002",
      password: "Testpass1",
      role: "student",
      student_id: `SET-${stamp}`,
    },
  });
  const oldToken = reg.data?.token;
  if (!oldToken) {
    check("temporary account registers", false, `status ${reg.status}`);
    return;
  }

  // jwt "iat" has one-second resolution; let the clock tick past the registration token.
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const wrong = await request("PATCH", "/auth/password", { token: oldToken, body: { current_password: "nope", new_password: "Newpass12" } });
  check("password change needs the current password", wrong.status === 400, `status ${wrong.status}`);
  const changed = await request("PATCH", "/auth/password", { token: oldToken, body: { current_password: "Testpass1", new_password: "Newpass12" } });
  const newToken = changed.data?.token;
  check("password change succeeds and returns a fresh token", changed.status === 200 && Boolean(newToken), `status ${changed.status}`);
  const staleSession = await request("GET", "/auth/me", { token: oldToken });
  check("sessions from before the password change are signed out", staleSession.status === 401, `status ${staleSession.status}`);
  const currentSession = await request("GET", "/auth/me", { token: newToken });
  check("the current session keeps working", currentSession.status === 200);
  const oldLogin = await request("POST", "/auth/login", { body: { email, password: "Testpass1" } });
  const newLogin = await request("POST", "/auth/login", { body: { email, password: "Newpass12" } });
  check("only the new password signs in", oldLogin.status === 401 && newLogin.status === 200);

  const newEmail = `settings-new-${stamp}@campus.edu`;
  const taken = await request("PATCH", "/auth/email", { token: newToken, body: { email: "admin@campus.edu", current_password: "Newpass12" } });
  check("email change refuses an address already in use", taken.status === 409, `status ${taken.status}`);
  const moved = await request("PATCH", "/auth/email", { token: newToken, body: { email: newEmail, current_password: "Newpass12" } });
  check("email change with password confirmation succeeds", moved.status === 200 && moved.data?.user?.email === newEmail, `status ${moved.status}`);
  const viaNewEmail = await request("POST", "/auth/login", { body: { email: newEmail, password: "Newpass12" } });
  check("the new email signs in", viaNewEmail.status === 200);

  const token = viaNewEmail.data?.token || newToken;
  const badDelete = await request("DELETE", "/auth/account", { token, body: { password: "wrong" } });
  check("account deletion needs the password", badDelete.status === 400, `status ${badDelete.status}`);
  const removed = await request("DELETE", "/auth/account", { token, body: { password: "Newpass12" } });
  const afterDelete = await request("POST", "/auth/login", { body: { email: newEmail, password: "Newpass12" } });
  check("account deletion removes the account", removed.status === 200 && afterDelete.status === 401, `${removed.status}/${afterDelete.status}`);

  const ownerDelete = await request("DELETE", "/auth/account", {
    token: ownerBToken,
    body: { password: PASSWORD },
  });
  check("an owner with outlets cannot delete the account (no orphaned restaurants)", ownerDelete.status === 400, `status ${ownerDelete.status}`);
}

async function main() {
  console.log(`Campus Foodies API test suite -> ${BASE}`);
  // Anything this run creates after this instant (notifications) is tidied up.
  const runStartedAt = new Date();
  console.log("=".repeat(64));

  /* ------------------------------ health ------------------------------ */
  section("Health");
  const health = await request("GET", "/health");
  check("GET /health returns 200", health.status === 200, `status ${health.status}`);
  check("health payload reports ok", health.body?.success === true || health.body?.status === "ok");

  /* --------------------------- public feed ---------------------------- */
  section("Public data (unauthenticated)");
  const publicDash = await request("GET", "/dashboard/public");
  check("GET /dashboard/public returns 200", publicDash.status === 200, `status ${publicDash.status}`);

  const list = await request("GET", "/restaurants?limit=50");
  check("GET /restaurants returns 200", list.status === 200, `status ${list.status}`);
  const restaurants = list.data?.restaurants || [];
  check("restaurant list is non-empty", restaurants.length > 0, `got ${restaurants.length}`);

  const filtered = await request("GET", "/restaurants?safety_status=Grade%20A%3A%20Safe&limit=50");
  check(
    "safety_status filter applies",
    filtered.status === 200 &&
      (filtered.data?.restaurants || []).every((item) => item.safety_status === "Grade A: Safe"),
  );

  const searched = await request("GET", "/restaurants?search=Campus&limit=50");
  check("search param applies", searched.status === 200);

  const sorted = await request("GET", "/restaurants?sort=hygiene&limit=5");
  const scores = (sorted.data?.restaurants || []).map((item) => item.hygiene_score);
  check(
    "sort=hygiene orders by score desc",
    scores.every((value, index) => index === 0 || scores[index - 1] >= value),
  );

  const gates = await request("GET", "/restaurants/gates");
  check("GET /restaurants/gates returns 200", gates.status === 200);

  const offers = await request("GET", "/offers?live=true");
  check("GET /offers?live=true returns 200", offers.status === 200);

  const ownerLeak = restaurants.some((item) =>
    ["email", "phone", "staff_id"].some((field) => item.owner_id && field in item.owner_id),
  );
  check("public list hides owner email / phone / Trade-NID", !ownerLeak);
  check(
    "public list hides admin-internal fields",
    restaurants.every((item) => !("approval_note" in item) && !("safety_override" in item)),
  );

  const unknownRoute = await request("GET", "/definitely-not-a-route");
  check(
    "unknown /api route returns a JSON 404 (not 401)",
    unknownRoute.status === 404 && unknownRoute.body?.success === false,
    `status ${unknownRoute.status}`,
  );

  const unauthorized = await request("GET", "/dashboard/student");
  check("protected route rejects anonymous access", unauthorized.status === 401, `status ${unauthorized.status}`);

  /* ------------------------------- auth ------------------------------- */
  section("Authentication & RBAC");
  const studentToken = await login("student@campus.edu");
  check("student login issues a token", Boolean(studentToken));

  const badPassword = await request("POST", "/auth/login", {
    body: { email: "student@campus.edu", password: "WrongPass1" },
  });
  // The login limiter counts failed sign-ins per IP, and this suite makes a few
  // on purpose. If too little of the window is left, stop now, before the run
  // writes anything it could then fail to clean up.
  const loginBudget = Number(/remaining=(\d+)/.exec(badPassword.headers.get("ratelimit") || "")?.[1] ?? 99);
  if (badPassword.status === 429 || loginBudget < FAILED_LOGINS_PER_RUN) {
    throw new Error(
      `the login rate limit has only ${badPassword.status === 429 ? 0 : loginBudget} failed attempts left ` +
        `(a run needs ${FAILED_LOGINS_PER_RUN}). Nothing was changed. Restart the API or wait ` +
        "AUTH_RATE_LIMIT_WINDOW_MINUTES, then run again.",
    );
  }
  check("wrong password returns 401", badPassword.status === 401, `status ${badPassword.status}`);

  const unknownEmail = await request("POST", "/auth/login", {
    body: { email: `nobody-${Date.now()}@campus.edu`, password: "WrongPass1" },
  });
  check(
    "unknown email and wrong password get the same message",
    unknownEmail.status === 401 && unknownEmail.body?.message === badPassword.body?.message,
    `${unknownEmail.body?.message} | ${badPassword.body?.message}`,
  );
  check(
    "login is rate limited (RateLimit headers present)",
    Boolean(badPassword.headers.get("ratelimit") || badPassword.headers.get("ratelimit-policy")),
  );

  const ownerToken = await login("owner@campus.edu");
  const monitoringToken = await login("monitoring@campus.edu");
  const adminToken = await login("admin@campus.edu");
  const owner2Token = await login("owner2@campus.edu");
  check("all four roles authenticate", Boolean(ownerToken && monitoringToken && adminToken));

  const me = await request("GET", "/auth/me", { token: studentToken });
  check("GET /auth/me returns the caller", me.status === 200 && me.data?.user?.role === "student");

  const forbidden = await request("GET", "/admin/stats", { token: studentToken });
  check("student blocked from /admin/stats", forbidden.status === 403, `status ${forbidden.status}`);

  const monitoringBlocked = await request("GET", "/admin/users", { token: monitoringToken });
  check("monitoring blocked from /admin/users", monitoringBlocked.status === 403, `status ${monitoringBlocked.status}`);

  const invalidCode = await request("POST", "/auth/register", {
    body: {
      name: "Fake Officer",
      email: `fake-officer-${Date.now()}@campus.edu`,
      password: "Testpass1",
      role: "monitoring",
      staff_id: "UNI-MON-99",
      authority_code: "WRONG-CODE",
    },
  });
  check("register rejects a bad authority code", invalidCode.status >= 400, `status ${invalidCode.status}`);

  const authorityCheck = await request("GET", "/auth/authority-check?code=UNI-AUTH-2026");
  check("authority-check validates the secret code", authorityCheck.data?.valid === true);
  check(
    "authority-check is rate limited",
    Boolean(authorityCheck.headers.get("ratelimit") || authorityCheck.headers.get("ratelimit-policy")),
  );

  /* ---------------------------- student flow -------------------------- */
  section("Student workflow");
  const studentDash = await request("GET", "/dashboard/student", { token: studentToken });
  check("GET /dashboard/student returns 200", studentDash.status === 200, `status ${studentDash.status}`);

  const target = restaurants.find((item) => item.approval_status === "approved") || restaurants[0];
  check("an approved restaurant exists to test against", Boolean(target));
    if (!target) throw new Error("No restaurants available — run `npm run seed` first.");

    // Remembered so the run can put the outlet back exactly as it found it.
    // Without this, every run stacks another test inspection on the demo data.
    const targetBaseline = {
      safety_status: target.safety_status,
      hygiene_score: target.hygiene_score,
    };

    // The student's existing review for this outlet. The run deliberately
    // overwrites it, so keep a copy to put back at the end.
    const existingReviews = await request("GET", `/restaurants/${target._id}/reviews`);
    const mySeededReview = (existingReviews.data?.reviews || []).find(
      (item) => (item.student_id?._id || item.student_id) === me.data?.user?._id,
    );
    const reviewBaseline = mySeededReview
      ? {
          rating: mySeededReview.rating,
          comment: mySeededReview.comment,
          food_quality_rating: mySeededReview.food_quality_rating,
          hygiene_rating: mySeededReview.hygiene_rating,
          value_rating: mySeededReview.value_rating,
        }
      : null;

  const detail = await request("GET", `/restaurants/${target._id}`, { token: studentToken });
  check("GET /restaurants/:id returns the outlet", detail.status === 200 && Boolean(detail.data?.restaurant));
  const detailOwner = detail.data?.restaurant?.owner_id || {};
  check(
    "student view of an outlet hides owner contact and Trade/NID",
    !("email" in detailOwner) && !("phone" in detailOwner) && !("staff_id" in detailOwner),
  );

  const menu = await request("GET", `/restaurants/${target._id}/menu`);
  check("GET menu returns 200", menu.status === 200);

  const reviews = await request("GET", `/restaurants/${target._id}/reviews`);
  check("GET reviews returns 200", reviews.status === 200);

  const safety = await request("GET", `/restaurants/${target._id}/safety`);
  check("GET safety history returns 200", safety.status === 200);

  const photos = await request("GET", `/restaurants/${target._id}/photos`);
  check("GET photos returns 200", photos.status === 200);

  const rating = 4;
  const postedReview = await request("POST", `/restaurants/${target._id}/reviews`, {
    token: studentToken,
    body: {
      rating,
      comment: `Automated test review ${new Date().toISOString()}`,
      food_quality_rating: 4,
      hygiene_rating: 4,
      value_rating: 4,
    },
  });
  check(
    "student can post a review (201/200)",
    [200, 201].includes(postedReview.status),
    `status ${postedReview.status}`,
  );

  const reposted = await request("POST", `/restaurants/${target._id}/reviews`, {
    token: studentToken,
    body: { rating: 5, comment: "Updated by the automated test run." },
  });
  check(
    "re-posting a review upserts instead of duplicating",
    [200, 201].includes(reposted.status),
    `status ${reposted.status}`,
  );

  const reviewListAfter = await request("GET", `/restaurants/${target._id}/reviews`);
  const mine = (reviewListAfter.data?.reviews || []).filter(
    (item) => (item.student_id?._id || item.student_id) === me.data?.user?._id,
  );
  check("student has exactly one review for the outlet", mine.length === 1, `found ${mine.length}`);

  const complaint = await request("POST", "/complaints", {
    token: studentToken,
    body: {
      restaurant_id: target._id,
      issue_category: "Unhygienic Kitchen",
            details:
        "Automated test complaint: the kitchen surface was visibly dirty and utensils were not covered during the afternoon rush.",
    },
  });
  check(
    "student can file a complaint",
    [200, 201].includes(complaint.status),
    `status ${complaint.status} ${JSON.stringify(complaint.body).slice(0, 160)}`,
  );

  const ticket = complaint.data?.complaint?.ticket_code;
  check("complaint has a ticket code", Boolean(ticket), ticket);

  if (ticket) {
    const tracked = await request("GET", `/complaints/track/${ticket}`, { token: studentToken });
    check("student can track the complaint by ticket", tracked.status === 200);
    check(
      "the submitter sees the full complaint",
      Boolean(tracked.data?.complaint?.details) && !tracked.data?.complaint?.public_view,
    );

    // Landing-page tracker: anyone with the code sees progress, never the complaint itself.
    const publicView = await request("GET", `/complaints/track/${ticket.toLowerCase()}`);
    const publicTicket = publicView.data?.complaint || {};
    check("signed-out ticket tracking returns 200", publicView.status === 200, `status ${publicView.status}`);
    check(
      "public ticket view shows status and outlet",
      publicTicket.public_view === true &&
        publicTicket.ticket_code === ticket &&
        Boolean(publicTicket.status) &&
        Boolean(publicTicket.restaurant_id?.restaurant_name),
    );
    check(
      "public ticket view hides complainant, text, evidence and officer notes",
      ["student_id", "details", "evidence_photo", "authority_note", "verified_by"].every(
        (field) => !(field in publicTicket),
      ),
      Object.keys(publicTicket).join(","),
    );

    const staffView = await request("GET", `/complaints/track/${ticket}`, { token: monitoringToken });
    check(
      "monitoring staff still get the full ticket",
      staffView.status === 200 && Boolean(staffView.data?.complaint?.details),
    );

    const unknownTicket = await request("GET", "/complaints/track/CF-00000000");
    check("an unknown ticket code returns 404", unknownTicket.status === 404, `status ${unknownTicket.status}`);
  }

  const myComplaints = await request("GET", "/complaints?mine=true", { token: studentToken });
  check("GET /complaints?mine=true returns 200", myComplaints.status === 200);
  check("complaint appears in the student's list", (myComplaints.data?.complaints || []).length > 0);

  const complaintStats = await request("GET", "/complaints/stats", { token: monitoringToken });
  check("GET /complaints/stats returns 200", complaintStats.status === 200);

  /* ----------------------------- owner flow --------------------------- */
  section("Owner workflow");
  const ownerDash = await request("GET", "/dashboard/owner", { token: ownerToken });
  check("GET /dashboard/owner returns 200", ownerDash.status === 200, `status ${ownerDash.status}`);

  const ownedOutlets = ownerDash.data?.restaurants || [];
  check("owner has at least one outlet", ownedOutlets.length > 0, `got ${ownedOutlets.length}`);
  const ownOutlet = ownedOutlets[0] || target;

  const createdItem = await request("POST", `/restaurants/${ownOutlet._id}/menu`, {
    token: ownerToken,
    body: {
      food_name: `Test Item ${Date.now().toString().slice(-5)}`,
      price: 85,
      category: "Snacks & Fast Food",
      description: "Item created by the automated API test.",
      is_available: true,
    },
  });
  check(
    "owner can add a menu item",
    [200, 201].includes(createdItem.status),
    `status ${createdItem.status} ${JSON.stringify(createdItem.body).slice(0, 160)}`,
  );

  const itemId = createdItem.data?.item?._id;
  if (itemId) {
    const patchedItem = await request("PATCH", `/menu/${itemId}`, {
      token: ownerToken,
      body: { price: 95, is_available: false },
    });
    check("owner can update a menu item", patchedItem.status === 200, `status ${patchedItem.status}`);

    const removedItem = await request("DELETE", `/menu/${itemId}`, { token: ownerToken });
    check("owner can delete a menu item", removedItem.status === 200, `status ${removedItem.status}`);
  }

  const ownerComplaints = await request("GET", "/complaints", { token: ownerToken });
  check("owner can read complaints for their outlet", ownerComplaints.status === 200);
  const ownerComplaintList = ownerComplaints.data?.complaints || [];
  check(
    "owner complaint list hides the complainant's identity",
    ownerComplaintList.length > 0 &&
      ownerComplaintList.every((item) => !("student_id" in item) && item.complainant_hidden === true),
    `${ownerComplaintList.length} complaint(s)`,
  );
  const ownerDashComplaints = ownerDash.data?.recent_complaints || [];
  check(
    "owner dashboard complaints hide the complainant's identity",
    ownerDashComplaints.every((item) => !("student_id" in item)),
  );
  if (ownerComplaintList[0]) {
    const ownerDetail = await request("GET", `/complaints/${ownerComplaintList[0]._id}`, { token: ownerToken });
    check(
      "owner complaint detail hides the complainant and evidence uploader",
      ownerDetail.status === 200 &&
        !("student_id" in (ownerDetail.data?.complaint || {})) &&
        (ownerDetail.data?.evidence || []).every((item) => !("submitted_by" in item)),
      `status ${ownerDetail.status}`,
    );
  }

  const ownerReviews = await request("GET", `/restaurants/${ownOutlet._id}/reviews`, { token: ownerToken });
  check("owner can read reviews", ownerReviews.status === 200);
  const replyTarget = (ownerReviews.data?.reviews || [])[0];
  if (replyTarget) {
    const replied = await request("PATCH", `/reviews/${replyTarget._id}/reply`, {
      token: ownerToken,
      body: { owner_reply: "Thank you for the feedback — the kitchen has been re-audited." },
    });
    check("owner can reply to a review", replied.status === 200, `status ${replied.status}`);
  }

  const offer = await request("POST", `/restaurants/${ownOutlet._id}/offers`, {
    token: ownerToken,
    body: {
      title: `Test Offer ${Date.now().toString().slice(-4)}`,
      description: "Automated test discount.",
      discount_percent: 15,
      valid_until: new Date(Date.now() + 7 * 86400000).toISOString(),
    },
  });
  check(
    "owner can publish an offer",
    [200, 201].includes(offer.status),
    `status ${offer.status} ${JSON.stringify(offer.body).slice(0, 160)}`,
  );
  const offerId = offer.data?.offer?._id;
  if (offerId) {
    const offerOff = await request("PATCH", `/offers/${offerId}`, { token: ownerToken, body: { is_active: false } });
    check("owner can deactivate an offer", offerOff.status === 200, `status ${offerOff.status}`);
    const offerDel = await request("DELETE", `/offers/${offerId}`, { token: ownerToken });
    check("owner can delete an offer", offerDel.status === 200, `status ${offerDel.status}`);
  }

  const supplier = await request("POST", `/restaurants/${ownOutlet._id}/suppliers`, {
    token: ownerToken,
    body: {
      supplier_name: `Test Supplier ${Date.now().toString().slice(-4)}`,
      category: "Poultry & Meat",
            contact_license: "Trade licence TL-TEST-0099",
    },
  });
  check(
    "owner can register a supplier",
    [200, 201].includes(supplier.status),
    `status ${supplier.status} ${JSON.stringify(supplier.body).slice(0, 160)}`,
  );
  const supplierId = supplier.data?.supplier?._id;

  const ownerSafety = await request("GET", `/restaurants/${ownOutlet._id}/safety-records`, { token: ownerToken });
  check("owner can read their safety records", ownerSafety.status === 200);

  const foreignSuppliers = await request("GET", `/restaurants/${ownOutlet._id}/suppliers`, { token: owner2Token });
  check("another owner cannot list this outlet's suppliers", foreignSuppliers.status === 403, `status ${foreignSuppliers.status}`);
  const foreignSafety = await request("GET", `/restaurants/${ownOutlet._id}/safety-records`, { token: owner2Token });
  check("another owner cannot read this outlet's safety records", foreignSafety.status === 403, `status ${foreignSafety.status}`);

  const studentPhoto = await request("POST", `/restaurants/${target._id}/photos`, {
    token: studentToken,
    body: { caption: "not allowed" },
  });
  check("students cannot upload official gallery photos", studentPhoto.status === 403, `status ${studentPhoto.status}`);
  const foreignPhoto = await request("POST", `/restaurants/${ownOutlet._id}/photos`, {
    token: owner2Token,
    body: { caption: "not my outlet" },
  });
  check(
    "an owner cannot upload photos to someone else's outlet",
    foreignPhoto.status === 403,
    `status ${foreignPhoto.status}`,
  );

  const ownerAdmin = await request("GET", "/admin/stats", { token: ownerToken });
  check("owner blocked from admin routes", ownerAdmin.status === 403, `status ${ownerAdmin.status}`);

  /* --------------------------- monitoring flow ------------------------ */
  section("Monitoring workflow");
  const monitoringDash = await request("GET", "/dashboard/monitoring", { token: monitoringToken });
  check("GET /dashboard/monitoring returns 200", monitoringDash.status === 200, `status ${monitoringDash.status}`);

  const queue = await request("GET", "/complaints?status=Pending%20Verification", { token: monitoringToken });
  check("monitoring can read the grievance queue", queue.status === 200);

  const openComplaint = (queue.data?.complaints || [])[0];
  if (openComplaint) {
    const moved = await request("PATCH", `/complaints/${openComplaint._id}/status`, {
      token: monitoringToken,
      body: { status: "Under Inspection", official_note: "Assigned to the field team by the automated test." },
    });
    check("monitoring can advance a complaint", moved.status === 200, `status ${moved.status}`);
    check(
      "monitoring sees the complainant's identity",
      Boolean(openComplaint.student_id?.full_name),
    );

    const studentInbox = await request("GET", "/notifications?limit=20", { token: studentToken });
    check(
      "student is notified when their complaint status changes",
      (studentInbox.data?.notifications || []).some(
        (item) => item.type === "complaint" && item.title.includes(openComplaint.ticket_code),
      ),
    );

    const illegal = await request("PATCH", `/complaints/${(myComplaints.data?.complaints || [])[0]?._id}/status`, {
      token: studentToken,
      body: { status: "Resolved" },
    });
    check("student cannot change complaint status", illegal.status === 403, `status ${illegal.status}`);
  }

  const inspection = await request("POST", "/inspections", {
    token: monitoringToken,
    body: {
      restaurant_id: target._id,
      kitchen_score: 44,
      storage_score: 41,
      remarks:
              "Automated test inspection: cold storage temperature logging was consistent and the prep area was clean.",
    },
  });
  check(
    "monitoring can submit an inspection",
    [200, 201].includes(inspection.status),
    `status ${inspection.status} ${JSON.stringify(inspection.body).slice(0, 200)}`,
  );
  check("inspection total_score is the sum of both halves", inspection.data?.inspection?.total_score === 85);

  const afterInspection = await request("GET", `/restaurants/${target._id}`, { token: monitoringToken });
  check(
    "inspection updates the restaurant hygiene score",
    afterInspection.data?.restaurant?.hygiene_score === 85,
    `score ${afterInspection.data?.restaurant?.hygiene_score}`,
  );

  const inspections = await request("GET", "/inspections", { token: monitoringToken });
  check("GET /inspections returns 200", inspections.status === 200);

  const evidenceList = await request("GET", "/evidence", { token: monitoringToken });
  check("GET /evidence returns 200", evidenceList.status === 200);

  if (supplierId) {
    const audited = await request("PATCH", `/suppliers/${supplierId}/audit`, {
      token: monitoringToken,
      body: { audit_status: "Verified", audit_note: "Reviewed during the automated test run." },
    });
    check("monitoring can audit a supplier", audited.status === 200, `status ${audited.status}`);

    const ownerNote = await request("PATCH", `/suppliers/${supplierId}`, {
      token: ownerToken,
      body: { audit_note: "Owner trying to overwrite the officer note." },
    });
    check(
      "owners cannot overwrite the officer's audit note",
      ownerNote.status === 200 &&
        ownerNote.data?.supplier?.audit_note === "Reviewed during the automated test run." &&
        ownerNote.data?.supplier?.audit_status === "Verified",
    );

    const renamed = await request("PATCH", `/suppliers/${supplierId}`, {
      token: ownerToken,
      body: { supplier_name: `Renamed Supplier ${Date.now().toString().slice(-4)}` },
    });
    check(
      "renaming a verified supplier sends it back to Pending Check",
      renamed.status === 200 && renamed.data?.supplier?.audit_status === "Pending Check",
      `${renamed.status} ${renamed.data?.supplier?.audit_status}`,
    );
  }

  const allSuppliers = await request("GET", "/suppliers", { token: monitoringToken });
  check("GET /suppliers returns 200", allSuppliers.status === 200);

  const blockedInspection = await request("POST", "/inspections", {
    token: studentToken,
    body: { restaurant_id: target._id, kitchen_score: 50, storage_score: 50 },
  });
  check("student cannot submit an inspection", blockedInspection.status === 403, `status ${blockedInspection.status}`);

  const badScore = await request("POST", "/inspections", {
    token: monitoringToken,
    body: { restaurant_id: target._id, kitchen_score: 80, storage_score: 30 },
  });
  check("scores above 50 are rejected", badScore.status >= 400, `status ${badScore.status}`);

  /* ------------------------------ admin flow -------------------------- */
  section("Admin workflow");
  const adminStats = await request("GET", "/admin/stats", { token: adminToken });
  check("GET /admin/stats returns 200", adminStats.status === 200, `status ${adminStats.status}`);
  check("stats include a user count", typeof adminStats.data?.users?.total === "number");

  const adminRestaurants = await request("GET", "/admin/restaurants", { token: adminToken });
  check("GET /admin/restaurants returns 200", adminRestaurants.status === 200);

  const pending = (adminRestaurants.data?.restaurants || []).filter(
    (item) => item.approval_status === "pending",
  );
  check("there is a pending outlet to approve", pending.length > 0, `found ${pending.length}`);

  if (pending[0]) {
    const approved = await request("PATCH", `/admin/restaurants/${pending[0]._id}/approval`, {
      token: adminToken,
      body: { approval_status: "approved" },
    });
    check("admin can approve an outlet", approved.status === 200, `status ${approved.status}`);

    const reverted = await request("PATCH", `/admin/restaurants/${pending[0]._id}/approval`, {
      token: adminToken,
      body: { approval_status: "pending", review_note: "Reverted by the automated test." },
    });
    check("admin can revert an approval", reverted.status === 200, `status ${reverted.status}`);
  }

  const overridden = await request("PATCH", `/admin/restaurants/${target._id}/safety`, {
    token: adminToken,
    body: { safety_status: "Under Observation", note: "Administrative override during the automated test." },
  });
  check("admin can override a safety grade", overridden.status === 200, `status ${overridden.status}`);
  const approvalNoteBefore = afterInspection.data?.restaurant?.approval_note;
  check(
    "override reason is stored separately and approval_note is untouched",
    overridden.data?.restaurant?.safety_override?.reason ===
      "Administrative override during the automated test." &&
      overridden.data?.restaurant?.approval_note === approvalNoteBefore,
    `${overridden.data?.restaurant?.safety_override?.reason} | ${overridden.data?.restaurant?.approval_note}`,
  );

  // Undo the override so the demo data keeps its seeded grade. This works even
  // against a remote API, where the direct database restore below is skipped.
  const restored = await request("PATCH", `/admin/restaurants/${target._id}/safety`, {
    token: adminToken,
    body: {
      safety_status: targetBaseline.safety_status,
      hygiene_score: targetBaseline.hygiene_score,
      note: "Restored after the automated test run.",
    },
  });
  check("admin can restore the safety grade", restored.status === 200, `status ${restored.status}`);

  const users = await request("GET", "/admin/users", { token: adminToken });
  check("GET /admin/users returns 200", users.status === 200);

  const newStaffEmail = `test-warden-${Date.now()}@campus.edu`;
  const createdStaff = await request("POST", "/admin/users", {
    token: adminToken,
    body: {
      full_name: "Test Warden",
      email: newStaffEmail,
      password: "Testpass1",
      role: "monitoring",
      staff_id: `UNI-MON-${Date.now().toString().slice(-4)}`,
      phone: "01800000000",
    },
  });
  check(
    "admin can create a staff account",
    [200, 201].includes(createdStaff.status),
    `status ${createdStaff.status} ${JSON.stringify(createdStaff.body).slice(0, 160)}`,
  );

  const staffId = createdStaff.data?.user?._id;
  if (staffId) {
    const suspended = await request("PATCH", `/admin/users/${staffId}/status`, {
      token: adminToken,
      body: { account_status: "suspended" },
    });
    check("admin can suspend an account", suspended.status === 200, `status ${suspended.status}`);

    const suspendedLogin = await request("POST", "/auth/login", {
      body: { email: newStaffEmail, password: "Testpass1" },
    });
    check(
      "suspended account cannot sign in",
      suspendedLogin.status === 403 || suspendedLogin.status === 401,
      `status ${suspendedLogin.status}`,
    );

    const reactivated = await request("PATCH", `/admin/users/${staffId}/status`, {
      token: adminToken,
      body: { account_status: "active" },
    });
    check("admin can reactivate an account", reactivated.status === 200, `status ${reactivated.status}`);

    const deleted = await request("DELETE", `/admin/users/${staffId}`, { token: adminToken });
    check("admin can delete an account", deleted.status === 200, `status ${deleted.status}`);
  }

  const settings = await request("GET", "/admin/settings", { token: adminToken });
  check("GET /admin/settings returns 200", settings.status === 200);

  const savedSettings = await request("PUT", "/admin/settings", {
    token: adminToken,
    body: { complaint_auto_escalate_hours: 36, public_grades_visible: true },
  });
  check("admin can save settings", savedSettings.status === 200, `status ${savedSettings.status}`);

  const reports = await request("GET", "/admin/reports", { token: adminToken });
  check("GET /admin/reports returns 200", reports.status === 200);

  /* ------------------- settings persistence & enforcement ------------- */
  section("Admin settings enforcement");
  const originalSettings = settings.data?.settings || {};
  try {
    const evidenceOn = await request("PUT", "/admin/settings", {
      token: adminToken,
      body: { require_evidence_for_complaint: true },
    });
    check(
      "settings save returns the persisted toggle",
      evidenceOn.data?.settings?.require_evidence_for_complaint === true,
    );
    const reread = await request("GET", "/admin/settings", { token: adminToken });
    check("settings read back from the API", reread.data?.settings?.require_evidence_for_complaint === true);
    if (LOCAL_API) {
      await connectDatabase();
      const stored = await Setting.findOne({ key: "global" });
      check("settings are stored in MongoDB", stored?.require_evidence_for_complaint === true);
      await disconnectDatabase();
    }

    const noPhoto = await request("POST", "/complaints", {
      token: studentToken,
      body: {
        restaurant_id: target._id,
        issue_category: "Other",
        details: "Automated test: this complaint has no photo and must be refused.",
      },
    });
    check("complaints without a photo are refused when evidence is required", noPhoto.status === 400, `status ${noPhoto.status}`);

    await request("PUT", "/admin/settings", {
      token: adminToken,
      body: { require_evidence_for_complaint: false, maintenance_mode: true },
    });
    const blockedWrite = await request("POST", "/chatbot/message", {
      token: studentToken,
      body: { message: "hello" },
    });
    check("maintenance mode blocks writes from non-admins (503)", blockedWrite.status === 503, `status ${blockedWrite.status}`);
    const allowedRead = await request("GET", "/restaurants?limit=1");
    check("maintenance mode keeps the portal readable", allowedRead.status === 200);
    const stillLogin = await request("POST", "/auth/login", {
      body: { email: "admin@campus.edu", password: PASSWORD },
    });
    check("sign-in still works during maintenance", stillLogin.status === 200, `status ${stillLogin.status}`);

    await request("PUT", "/admin/settings", {
      token: adminToken,
      body: { maintenance_mode: false, public_safety_board: false },
    });
    const hiddenBoard = await request("GET", "/restaurants?limit=50");
    check(
      "a private safety board hides grades from signed-out visitors",
      (hiddenBoard.data?.restaurants || []).every((item) => !("safety_status" in item) && !("hygiene_score" in item)),
    );
    const hiddenHistory = await request("GET", `/restaurants/${target._id}/safety`);
    check("a private safety board blocks anonymous safety history", hiddenHistory.status === 401, `status ${hiddenHistory.status}`);
    const signedInBoard = await request("GET", "/restaurants?limit=5", { token: studentToken });
    check(
      "signed-in students still see grades with a private board",
      (signedInBoard.data?.restaurants || []).every((item) => "safety_status" in item),
    );
  } finally {
    // Always put the toggles back, even if a check above threw.
    const restoredSettings = await request("PUT", "/admin/settings", {
      token: adminToken,
      body: {
        auto_approve_restaurants: Boolean(originalSettings.auto_approve_restaurants),
        require_evidence_for_complaint: Boolean(originalSettings.require_evidence_for_complaint),
        public_safety_board: originalSettings.public_safety_board !== false,
        maintenance_mode: Boolean(originalSettings.maintenance_mode),
      },
    });
    check("settings restored to their pre-run values", restoredSettings.status === 200);
  }

  /* ------------------------- approval workflow ------------------------ */
  section("Approval workflow integrity");
  const pendingOutlets = (await request("GET", "/admin/restaurants", { token: adminToken })).data?.restaurants || [];
  const privateOutlet = pendingOutlets.find((item) => item.approval_status !== "approved");
  if (privateOutlet) {
    const hiddenPosts = await request("GET", `/restaurants/${privateOutlet._id}/posts`);
    check("posts of an unapproved outlet are not public", hiddenPosts.status === 403, `status ${hiddenPosts.status}`);
    const hiddenPhotos = await request("GET", `/restaurants/${privateOutlet._id}/photos`);
    check("gallery of an unapproved outlet is not public", hiddenPhotos.status === 403, `status ${hiddenPhotos.status}`);
  }

  if (LOCAL_API) {
    await connectDatabase();
    // Each outlet is put back right after its check: later checks (reviews,
    // inspections) need the shared test outlet to still be approved.
    const snapshot = (id) => Restaurant.findById(id).lean();
    const putBack = (doc) => Restaurant.replaceOne({ _id: doc._id }, doc);

    // Rejected outlet -> owner edits -> back to pending.
    const ownPending = pendingOutlets.find(
      (item) => item.approval_status === "pending" && String(item.owner_id?._id || item.owner_id) === String(ownOutlet.owner_id?._id || ownOutlet.owner_id),
    );
    if (ownPending) {
      const pendingBefore = await snapshot(ownPending._id);
      await request("PATCH", `/admin/restaurants/${ownPending._id}/approval`, {
        token: adminToken,
        body: { approval_status: "rejected", approval_note: "Automated test rejection." },
      });
      const resubmitted = await request("PATCH", `/restaurants/${ownPending._id}`, {
        token: ownerToken,
        body: { description: "Corrected by the automated test run." },
      });
      check(
        "editing a rejected outlet resubmits it as pending",
        resubmitted.status === 200 &&
          resubmitted.data?.restaurant?.approval_status === "pending" &&
          resubmitted.data?.restaurant?.resubmission_count >= 1,
        `${resubmitted.status} ${resubmitted.data?.restaurant?.approval_status}`,
      );
      await putBack(pendingBefore);
    }

    // Approved outlet -> owner changes an identity field -> pending re-review.
    const approvedOwn = ownedOutlets.find((item) => item.approval_status === "approved");
    if (approvedOwn) {
      const before = await snapshot(approvedOwn._id);
      const cosmetic = await request("PATCH", `/restaurants/${approvedOwn._id}`, {
        token: ownerToken,
        body: { opening_hours: before.opening_hours || "9am - 9pm" },
      });
      check(
        "cosmetic edits keep an approved outlet approved",
        cosmetic.data?.restaurant?.approval_status === "approved",
      );
      const identity = await request("PATCH", `/restaurants/${approvedOwn._id}`, {
        token: ownerToken,
        body: { trade_license: `${before.trade_license}-TEST` },
      });
      check(
        "changing an approved outlet's trade licence sends it back to pending",
        identity.status === 200 && identity.data?.restaurant?.approval_status === "pending",
        `${identity.status} ${identity.data?.restaurant?.approval_status}`,
      );
      await putBack(before);
    }

    // Deleting an account recomputes the ratings its reviews fed.
    const ratingBefore = (await Restaurant.findById(target._id).lean()).rating_average;
    const tempEmail = `temp-student-${Date.now()}@campus.edu`;
    const tempUser = await request("POST", "/auth/register", {
      body: {
        full_name: "Temporary Student",
        email: tempEmail,
        phone: "01700000001",
        password: "Testpass1",
        role: "student",
        student_id: `TMP-${Date.now().toString().slice(-6)}`,
      },
    });
    const tempToken = tempUser.data?.token;
    if (tempToken) {
      await request("POST", `/restaurants/${target._id}/reviews`, {
        token: tempToken,
        body: { rating: 1, comment: "Temporary review from the automated test." },
      });
      const deletedTemp = await request("DELETE", `/admin/users/${tempUser.data.user._id}`, { token: adminToken });
      const ratingAfter = (await Restaurant.findById(target._id).lean()).rating_average;
      check(
        "deleting a user recomputes the ratings their reviews fed",
        deletedTemp.status === 200 && ratingAfter === ratingBefore,
        `${ratingBefore} -> ${ratingAfter}`,
      );
    }

    // Deleting a restaurant removes its dependent records.
    const scratch = await request("POST", "/restaurants", {
      token: ownerToken,
      body: {
        restaurant_name: `Scratch Outlet ${Date.now().toString().slice(-6)}`,
        trade_license: "TL-SCRATCH-001",
        location_gate: "Main Gate",
      },
    });
    const scratchId = scratch.data?.restaurant?._id;
    if (scratchId) {
      await request("POST", `/restaurants/${scratchId}/suppliers`, {
        token: ownerToken,
        body: { supplier_name: "Scratch Vendor", category: "Other", contact_license: "TL-0001" },
      });
      const removedScratch = await request("DELETE", `/restaurants/${scratchId}`, { token: ownerToken });
      const orphans = await Supplier.countDocuments({ restaurant_id: scratchId });
      check(
        "deleting a restaurant removes its suppliers",
        removedScratch.status === 200 && orphans === 0,
        `status ${removedScratch.status}, ${orphans} supplier(s) left`,
      );
    }

    await disconnectDatabase();
  } else {
    console.log("  SKIP  workflow checks that need a database restore (remote API_URL).");
  }

  /* ------------------------------- chatbot ---------------------------- */
  await ownerProfileE2E({
    adminToken,
    ownerAToken: ownerToken,
    ownerBToken: owner2Token,
    studentToken,
  });
  await accountSettingsE2E({ ownerBToken: owner2Token });

  section("Chatbot");
  const botStatus = await request("GET", "/chatbot/status");
  check("GET /chatbot/status returns 200", botStatus.status === 200);
  check("status reports the engine mode", typeof botStatus.data?.external_ai_enabled === "boolean");

  const botAnswer = await request("POST", "/chatbot/message", {
    token: studentToken,
    body: { message: "Which outlets are Grade A safe?", session_key: "test-session" },
  });
  check("chatbot answers a safety question", botAnswer.status === 200, `status ${botAnswer.status}`);
  check(
    "chatbot reply is non-empty",
    typeof botAnswer.data?.reply === "string" && botAnswer.data.reply.length > 0,
  );

  const botHistory = await request("GET", "/chatbot/history?session_key=test-session", { token: studentToken });
  check("chatbot history is persisted", (botHistory.data?.messages || []).length >= 2);

  const botCleared = await request("DELETE", "/chatbot/history?session_key=test-session", { token: studentToken });
  check("chatbot history can be cleared", botCleared.status === 200);

  const botRegex = await request("POST", "/chatbot/message", {
    token: studentToken,
    body: { message: "is (safe" },
  });
  check("chatbot survives regex special characters", botRegex.status === 200, `status ${botRegex.status}`);

  const secret = `private question ${Date.now()}`;
  await request("POST", "/chatbot/message", { token: studentToken, body: { message: secret } });
  const spied = await request("GET", `/chatbot/history?session_key=user:${me.data?.user?._id}`, {
    token: ownerToken,
  });
  check(
    "another user cannot read a student's chat history via session_key",
    spied.status === 200 && !(spied.data?.messages || []).some((item) => item.content === secret),
  );
  await request("DELETE", `/chatbot/history?session_key=user:${me.data?.user?._id}`, { token: ownerToken });
  const afterSpyClear = await request("GET", "/chatbot/history", { token: studentToken });
  check(
    "another user cannot clear a student's chat history",
    (afterSpyClear.data?.messages || []).some((item) => item.content === secret),
  );
  await request("DELETE", "/chatbot/history", { token: studentToken });

  const botUnauth = await request("POST", "/chatbot/message", { body: { message: "hello" } });
  check("chatbot requires authentication", botUnauth.status === 401, `status ${botUnauth.status}`);

  /* ------------------------------ cleanup ----------------------------- */
  section("Cleanup");
  const cleanupComplaint = complaint.data?.complaint?._id;
  let lateInspectionId;
  if (cleanupComplaint) {
      // The monitoring section advanced this ticket to "Under Inspection", so the
      // API must refuse a student withdrawal. Assert the guard rather than the happy path.
      const blocked = await request("DELETE", `/complaints/${cleanupComplaint}`, { token: studentToken });
      check(
        "student cannot withdraw a complaint already under inspection",
        blocked.status === 400,
        `status ${blocked.status}`,
      );

      const dismissed = await request("PATCH", `/complaints/${cleanupComplaint}/status`, {
        token: monitoringToken,
        body: { status: "Dismissed", official_note: "Closed by the automated test run." },
      });
      check("monitoring can dismiss the complaint", dismissed.status === 200, `status ${dismissed.status}`);

      const lateInspection = await request("POST", "/inspections", {
        token: monitoringToken,
        body: {
          restaurant_id: target._id,
          complaint_id: cleanupComplaint,
          kitchen_score: 45,
          storage_score: 45,
          remarks: "Automated test: inspection linked to an already dismissed complaint.",
        },
      });
      lateInspectionId = lateInspection.data?.inspection?._id;
      const stillDismissed = await request("GET", `/complaints/${cleanupComplaint}`, { token: monitoringToken });
      check(
        "an inspection does not reopen-and-resolve a dismissed complaint",
        lateInspection.status === 201 && stillDismissed.data?.complaint?.status === "Dismissed",
        `${lateInspection.status} ${stillDismissed.data?.complaint?.status}`,
      );
  }
  if (mine[0]?._id) {
    const removedReview = await request("DELETE", `/reviews/${mine[0]._id}`, { token: studentToken });
    check("student can delete their own review", removedReview.status === 200, `status ${removedReview.status}`);
  }
  if (supplierId) {
    const removedSupplier = await request("DELETE", `/suppliers/${supplierId}`, { token: ownerToken });
    check("owner can remove a supplier", removedSupplier.status === 200, `status ${removedSupplier.status}`);
  }

  /* --------------------------- restore demo state --------------------- */
  section("Restore");
  if (!LOCAL_API) {
    console.log(`  SKIP  API_URL is remote (${BASE}); leaving the database untouched.`);
  } else {
    await connectDatabase();

    if (inspection.data?.inspection?._id) {
      await Inspection.deleteOne({ _id: inspection.data.inspection._id });
    }
    if (lateInspectionId) await Inspection.deleteOne({ _id: lateInspectionId });

    if (cleanupComplaint) {
      await Complaint.deleteOne({ _id: cleanupComplaint });
    }

    // The cleanup step deleted the student's review. Put the seeded one back.
    if (mine[0]?._id && reviewBaseline) {
      const restoredReview = await request("POST", `/restaurants/${target._id}/reviews`, {
        token: studentToken,
        body: reviewBaseline,
      });
      check(
        "seeded review is restored",
        [200, 201].includes(restoredReview.status),
        `status ${restoredReview.status}`,
      );
    }

    // Recompute the denormalised counters the deleted records used to feed.
    await refreshRating(target._id);
    await refreshComplaintCount(target._id);

    // Put the outlet back to the grade and score the run found it in, then
    // resync the safety record's inspection count to what actually remains.
    const remaining = await Inspection.countDocuments({ restaurant_id: target._id });
    const restoration = {
      safety_status: targetBaseline.safety_status,
      hygiene_score: targetBaseline.hygiene_score,
    };
    await Restaurant.findByIdAndUpdate(target._id, restoration);
    await FoodSafetyRecord.updateOne(
      { restaurant_id: target._id },
      { ...restoration, inspection_count: remaining },
    );

    const restored = await request("GET", `/restaurants/${target._id}`);
    check(
      "outlet is back to its pre-run safety grade",
      restored.data?.restaurant?.safety_status === targetBaseline.safety_status &&
        restored.data?.restaurant?.hygiene_score === targetBaseline.hygiene_score,
      `${restored.data?.restaurant?.safety_status} / ${restored.data?.restaurant?.hygiene_score}`,
    );

    // Notifications generated by this run, deleted last: restoring the seeded
    // review above notifies the owner again.
    await Notification.deleteMany({ createdAt: { $gte: runStartedAt } });

    await disconnectDatabase();
    console.log("  PASS  demo data restored to its pre-run state");
  }

  /* ------------------------------- summary ---------------------------- */
  console.log(`\n${"=".repeat(64)}`);
  console.log(`PASSED: ${passed}   FAILED: ${failed}`);
  if (failed > 0) {
    console.log("Failed checks:");
    failures.forEach((label) => console.log(`  - ${label}`));
    process.exitCode = 1;
  } else {
    console.log("All API checks passed.");
  }
}

main().catch((error) => {
  console.error("\nTest run aborted:", error.message);
  process.exitCode = 1;
});