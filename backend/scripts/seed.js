/**
 * Seeds the Campus Foodies database with a realistic demo dataset covering all
 * four roles so every dashboard has data on first run.
 *
 *   npm run seed          # insert missing documents, keep existing ones
 *   npm run seed:fresh    # wipe the collections first
 */
const mongoose = require("mongoose");
const { connectDatabase, disconnectDatabase } = require("../config/db");
const {
  User,
  Restaurant,
  MenuItem,
  Review,
  Complaint,
  Offer,
  Supplier,
  Inspection,
  FoodSafetyRecord,
  FoodPhoto,
  ChatbotMessage,
  Evidence,
    Post,
    Notification,
} = require("../models");
const { generateTicketCode } = require("../utils/codes");

const DEMO_PASSWORD = "Campus@123";

const users = [
  {
    full_name: "Rafiz Ahmed",
    email: "student@campus.edu",
    phone: "+8801700000001",
    role: "student",
    student_id: "221-15-4892",
    department: "Software Engineering",
  },
  {
    full_name: "Nusrat Jahan",
    email: "nusrat@campus.edu",
    phone: "+8801700000002",
    role: "student",
    student_id: "221-15-5011",
    department: "Computer Science",
  },
  {
    full_name: "Tanvir Hasan",
    email: "owner@campus.edu",
    phone: "+8801700000003",
    role: "owner",
    staff_id: "TRADE-2291",
    department: "Campus Dine Restaurant",
  },
  {
    full_name: "Abdul Halim",
    email: "owner2@campus.edu",
    phone: "+8801700000004",
    role: "owner",
    staff_id: "TRADE-3355",
    department: "Mayer Doa Hotel & Mess",
  },
  {
    full_name: "Sadia Islam",
    email: "monitoring@campus.edu",
    phone: "+8801700000005",
    role: "monitoring",
    staff_id: "UNI-MON-014",
    department: "Food Safety & Monitoring Unit",
  },
  {
    full_name: "Imran Chowdhury",
    email: "admin@campus.edu",
    phone: "+8801700000006",
    role: "admin",
    staff_id: "UNI-ADM-001",
    department: "Student Affairs Office",
  },
];

const restaurantSeeds = [
  {
    restaurant_name: "Campus Dine Restaurant",
    ownerEmail: "owner@campus.edu",
    description:
      "Full-course Bengali meals, biryani and fresh juice for students. Run under the university hygiene charter.",
    trade_license: "TL-2026-1102",
    location_gate: "Gate 2",
    address: "Ground floor, Student Centre, Daffodil Smart City",
    contact_phone: "+8801711002200",
    opening_hours: "8:00 AM - 10:00 PM",
        cover_photo_url: "/uploads/seed-campus-dine-cover.png",
        profile_photo_url: "/uploads/seed-campus-dine-avatar.png",
    approval_status: "approved",
    safety_status: "Grade A: Safe",
    hygiene_score: 92,
    rating_average: 4.4,
    rating_count: 2,
  },
  {
    restaurant_name: "Mayer Doa Hotel & Mess",
    ownerEmail: "owner2@campus.edu",
    description: "Affordable student mess with home-style cooking and daily lunch packages.",
    trade_license: "TL-2026-1188",
    location_gate: "North Gate",
    address: "House 14, Road 3, Birulia Bazar",
    contact_phone: "+8801711003300",
    opening_hours: "7:00 AM - 11:00 PM",
        cover_photo_url: "/uploads/seed-mayer-doa-cover.png",
        profile_photo_url: "/uploads/seed-mayer-doa-avatar.png",
    approval_status: "approved",
    safety_status: "Under Observation",
    hygiene_score: 68,
    rating_average: 3.6,
    rating_count: 1,
  },
  {
    restaurant_name: "Green Leaf Cafe",
    ownerEmail: "owner@campus.edu",
    description: "Fresh salads, wraps and smoothies. Vegetarian friendly with a clean open kitchen.",
    trade_license: "TL-2026-1204",
    location_gate: "Main Gate",
    address: "Level 2, Knowledge Tower",
    contact_phone: "+8801711004400",
    opening_hours: "9:00 AM - 9:00 PM",
        cover_photo_url: "/uploads/seed-green-leaf-cover.png",
        profile_photo_url: "/uploads/seed-green-leaf-avatar.png",
    approval_status: "approved",
    safety_status: "Grade A: Safe",
    hygiene_score: 95,
    rating_average: 4.8,
    rating_count: 1,
  },
  {
    restaurant_name: "Bismillah Biryani & Kabab",
    ownerEmail: "owner2@campus.edu",
    description: "Kacchi biryani and grilled kabab counter awaiting campus approval.",
    trade_license: "TL-2026-1310",
    location_gate: "South Gate",
    address: "Beside South Gate Bus Stand",
    contact_phone: "+8801711005500",
    opening_hours: "11:00 AM - 11:30 PM",
        cover_photo_url: "/uploads/seed-bismillah-cover.png",
        profile_photo_url: "/uploads/seed-bismillah-avatar.png",
    approval_status: "pending",
    safety_status: "Under Observation",
    hygiene_score: 70,
  },
  {
    restaurant_name: "Starlight Fast Food Corner",
    ownerEmail: "owner@campus.edu",
    description: "Burgers, sandwiches and fries near the library.",
    trade_license: "TL-2026-1366",
    location_gate: "Library Area",
    address: "Rooftop, Library Complex",
    contact_phone: "+8801711006600",
    opening_hours: "10:00 AM - 10:00 PM",
        cover_photo_url: "/uploads/seed-starlight-cover.png",
        profile_photo_url: "/uploads/seed-starlight-avatar.png",
    approval_status: "pending",
    safety_status: "Under Observation",
    hygiene_score: 70,
  },
];

const menuSeeds = {
  "Campus Dine Restaurant": [
    { food_name: "Chicken Kacchi Biryani", category: "Rice & Biryani", price: 180, description: "Aromatic basmati rice with marinated chicken." },
    { food_name: "Beef Tehari", category: "Rice & Biryani", price: 160, description: "Spiced beef with short-grain rice." },
    { food_name: "Vegetable Khichuri", category: "Breakfast", price: 90, description: "Comfort khichuri served with pickle and egg." },
    { food_name: "Lemon Iced Tea", category: "Beverages", price: 40, description: "Fresh brewed tea with lemon." },
  ],
  "Mayer Doa Hotel & Mess": [
    { food_name: "Student Lunch Package", category: "Combo Package", price: 70, description: "Rice, dal, seasonal vegetable, fish or chicken." },
    { food_name: "Beef Curry Plate", category: "Rice & Biryani", price: 120, description: "Home-style beef curry with rice." },
    { food_name: "Paratha with Dim Bhuna", category: "Breakfast", price: 50, description: "Two parathas with egg bhuna." },
  ],
  "Green Leaf Cafe": [
    { food_name: "Grilled Chicken Wrap", category: "Snacks & Fast Food", price: 150, description: "Whole wheat wrap with grilled chicken and yogurt sauce." },
    { food_name: "Caesar Salad Bowl", category: "Snacks & Fast Food", price: 140, description: "Romaine, croutons and parmesan." },
    { food_name: "Mango Protein Smoothie", category: "Beverages", price: 130, description: "Mango, yogurt and whey blend." },
    { food_name: "Chocolate Brownie", category: "Dessert", price: 80, description: "Warm fudge brownie." },
  ],
  "Bismillah Biryani & Kabab": [
    { food_name: "Mutton Kacchi", category: "Rice & Biryani", price: 260, description: "Premium mutton biryani." },
    { food_name: "Chicken Seekh Kabab", category: "Snacks & Fast Food", price: 120, description: "Charcoal grilled skewers." },
  ],
  "Starlight Fast Food Corner": [
    { food_name: "Beef Cheese Burger", category: "Snacks & Fast Food", price: 170, description: "Double patty with cheddar." },
    { food_name: "Loaded Fries", category: "Snacks & Fast Food", price: 110, description: "Fries with chicken and cheese sauce." },
  ],
};

const supplierSeeds = {
  "Campus Dine Restaurant": [
    { category: "Poultry & Meat", supplier_name: "Fresh Farm Poultry", contact_license: "VEND-7712 / 01711009900", audit_status: "Verified" },
    { category: "Cooking Oil & Spices", supplier_name: "Rahman Traders", contact_license: "VEND-6620 / 01711009901", audit_status: "Verified" },
    { category: "Drinking Water Jar", supplier_name: "Aqua Pure Water", contact_license: "VEND-5581 / 01711009902", audit_status: "Pending Check" },
  ],
  "Mayer Doa Hotel & Mess": [
    { category: "Rice & Grains", supplier_name: "Bazar Rice House", contact_license: "VEND-3391 / 01711009903", audit_status: "Flagged" },
    { category: "Fresh Vegetables", supplier_name: "Local Vegetable Farm", contact_license: "VEND-3392 / 01711009904", audit_status: "Verified" },
  ],
  "Green Leaf Cafe": [
    { category: "Fresh Vegetables", supplier_name: "Green Valley Hydroponics", contact_license: "VEND-8801 / 01711009905", audit_status: "Verified" },
  ],
};

const complaintSeeds = [
  {
    studentEmail: "student@campus.edu",
    restaurantName: "Mayer Doa Hotel & Mess",
    issue_category: "Unhygienic Kitchen",
    details:
      "The serving counter and utensils look greasy and the sink area has dirty standing water. Requesting a hygiene inspection.",
    status: "Under Inspection",
    authority_note: "Field inspection scheduled for this week.",
  },
  {
    studentEmail: "nusrat@campus.edu",
    restaurantName: "Mayer Doa Hotel & Mess",
    issue_category: "Stale / Spoiled Food",
    details: "The fish curry served at lunch had a sour smell. Two of my classmates also felt unwell afterwards.",
    status: "Pending Verification",
  },
  {
    studentEmail: "student@campus.edu",
    restaurantName: "Campus Dine Restaurant",
    issue_category: "Overcharging",
    details: "The counter charged BDT 200 for a biryani plate that the menu board lists at BDT 180.",
    status: "Resolved",
    authority_note: "Price board updated after discussion with the owner.",
  },
];

const inspectionSeeds = [
  {
    restaurantName: "Campus Dine Restaurant",
    kitchen_score: 46,
    storage_score: 46,
    decision_status: "Grade A: Safe",
    remarks: "Clean prep area, gloves in use, cold storage at 4C. Small improvement needed in waste bin lids.",
    daysAgo: 9,
  },
  {
    restaurantName: "Mayer Doa Hotel & Mess",
    kitchen_score: 34,
    storage_score: 34,
    decision_status: "Under Observation",
    remarks: "Open drains and unlabelled oil containers observed. Follow-up inspection required within 14 days.",
    daysAgo: 4,
  },
  {
    restaurantName: "Green Leaf Cafe",
    kitchen_score: 48,
    storage_score: 47,
    decision_status: "Grade A: Safe",
    remarks: "Excellent separation of veg and non-veg stations, all fridge thermometers calibrated.",
    daysAgo: 2,
  },
];

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

async function run() {
  const fresh = process.argv.includes("--fresh");
  await connectDatabase();

  if (fresh) {
    console.log("[seed] --fresh flag detected, clearing collections...");
    await Promise.all([
      User.deleteMany({}),
      Restaurant.deleteMany({}),
      MenuItem.deleteMany({}),
      Review.deleteMany({}),
      Complaint.deleteMany({}),
      Offer.deleteMany({}),
      Supplier.deleteMany({}),
      Inspection.deleteMany({}),
      FoodSafetyRecord.deleteMany({}),
      FoodPhoto.deleteMany({}),
      ChatbotMessage.deleteMany({}),
      Evidence.deleteMany({}),
            Post.deleteMany({}),
            Notification.deleteMany({}),
    ]);
  }

  /* --------------------------------- users -------------------------------- */
  const userMap = new Map();
  for (const seed of users) {
    let user = await User.findOne({ email: seed.email });
    if (!user) {
      user = new User(seed);
      await user.setPassword(DEMO_PASSWORD);
      await user.save();
      console.log(`[seed] created ${seed.role}: ${seed.email}`);
    }
    userMap.set(seed.email, user);
  }

  /* ------------------------------ restaurants ----------------------------- */
  const restaurantMap = new Map();
  for (const seed of restaurantSeeds) {
    const owner = userMap.get(seed.ownerEmail);
    const payload = { ...seed, owner_id: owner._id };
    delete payload.ownerEmail;

    let restaurant = await Restaurant.findOne({
      restaurant_name: seed.restaurant_name,
      owner_id: owner._id,
    });

    if (!restaurant) {
      if (payload.approval_status === "approved") {
        payload.reviewed_by = userMap.get("admin@campus.edu")._id;
        payload.reviewed_at = daysAgo(30);
      }
      restaurant = await Restaurant.create(payload);
      console.log(`[seed] created restaurant: ${seed.restaurant_name}`);
        } else if (
          seed.cover_photo_url &&
          (!restaurant.cover_photo_url || !restaurant.profile_photo_url)
        ) {
          // Backfill demo artwork on records created before these fields existed.
          restaurant.cover_photo_url = restaurant.cover_photo_url || seed.cover_photo_url;
          restaurant.profile_photo_url = restaurant.profile_photo_url || seed.profile_photo_url;
          await restaurant.save();
    }

    restaurantMap.set(seed.restaurant_name, restaurant);

    await FoodSafetyRecord.findOneAndUpdate(
      { restaurant_id: restaurant._id },
      {
        restaurant_id: restaurant._id,
        hygiene_score: restaurant.hygiene_score,
        safety_status: restaurant.safety_status,
        last_inspected: daysAgo(5),
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  /* --------------------------------- menu --------------------------------- */
  for (const [restaurantName, items] of Object.entries(menuSeeds)) {
    const restaurant = restaurantMap.get(restaurantName);
    if (!restaurant) continue;
    for (const item of items) {
      await MenuItem.findOneAndUpdate(
        { restaurant_id: restaurant._id, food_name: item.food_name },
        { ...item, restaurant_id: restaurant._id },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
    }
    console.log(`[seed] menu synced: ${restaurantName} (${items.length} items)`);
  }

  /* ------------------------------- suppliers ------------------------------ */
  for (const [restaurantName, items] of Object.entries(supplierSeeds)) {
    const restaurant = restaurantMap.get(restaurantName);
    if (!restaurant) continue;
    for (const item of items) {
      await Supplier.findOneAndUpdate(
        { restaurant_id: restaurant._id, supplier_name: item.supplier_name },
        {
          ...item,
          restaurant_id: restaurant._id,
          audited_by:
            item.audit_status === "Pending Check" ? undefined : userMap.get("monitoring@campus.edu")._id,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
    }
  }
  console.log("[seed] suppliers synced");

  /* ------------------------------ inspections ----------------------------- */
  const officer = userMap.get("monitoring@campus.edu");
  for (const seed of inspectionSeeds) {
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!restaurant) continue;

    const existing = await Inspection.findOne({
      restaurant_id: restaurant._id,
      remarks: seed.remarks,
    });
    if (existing) continue;

    await Inspection.create({
      restaurant_id: restaurant._id,
      officer_id: officer._id,
      inspection_type: "Routine",
      kitchen_score: seed.kitchen_score,
      storage_score: seed.storage_score,
      total_score: seed.kitchen_score + seed.storage_score,
      decision_status: seed.decision_status,
      remarks: seed.remarks,
      inspected_at: daysAgo(seed.daysAgo),
    });
  }

  // Re-derive the cached safety values from the inspections we just inserted.
  for (const restaurant of restaurantMap.values()) {
    const latest = await Inspection.findOne({ restaurant_id: restaurant._id }).sort({
      inspected_at: -1,
    });
    if (!latest) continue;
    restaurant.hygiene_score = latest.total_score;
    restaurant.safety_status = latest.decision_status;
    restaurant.last_inspected = latest.inspected_at;
    await restaurant.save();

    await FoodSafetyRecord.findOneAndUpdate(
      { restaurant_id: restaurant._id },
      {
        hygiene_score: latest.total_score,
        safety_status: latest.decision_status,
        last_inspected: latest.inspected_at,
        inspection_count: await Inspection.countDocuments({ restaurant_id: restaurant._id }),
        last_inspection_id: latest._id,
        last_remarks: latest.remarks,
        last_officer_id: latest.officer_id,
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }
  console.log("[seed] inspections synced");

  /* ------------------------------ complaints ------------------------------ */
  for (const seed of complaintSeeds) {
    const student = userMap.get(seed.studentEmail);
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!student || !restaurant) continue;

    const existing = await Complaint.findOne({ student_id: student._id, details: seed.details });
    if (existing) continue;

    const complaint = await Complaint.create({
      ticket_code: generateTicketCode("CMP"),
      student_id: student._id,
      restaurant_id: restaurant._id,
      issue_category: seed.issue_category,
      details: seed.details,
      status: seed.status,
      authority_note: seed.authority_note,
      verified_by: seed.status === "Pending Verification" ? undefined : officer._id,
      resolved_at: seed.status === "Resolved" ? daysAgo(2) : undefined,
    });
    console.log(`[seed] complaint ${complaint.ticket_code} (${seed.status})`);
  }

  // Refresh cached counters.
  for (const restaurant of restaurantMap.values()) {
    await Restaurant.updateOne(
      { _id: restaurant._id },
      { complaint_count: await Complaint.countDocuments({ restaurant_id: restaurant._id }) },
    );
  }

  /* -------------------------------- reviews ------------------------------- */
  const reviewSeeds = [
    {
      studentEmail: "student@campus.edu",
      restaurantName: "Campus Dine Restaurant",
      rating: 5,
      comment: "Fast service and the biryani is consistently good. Kitchen is visible from the counter.",
    },
    {
      studentEmail: "nusrat@campus.edu",
      restaurantName: "Campus Dine Restaurant",
      rating: 4,
      comment: "Great taste for the price. Seating gets crowded during the lunch break.",
    },
    {
      studentEmail: "student@campus.edu",
      restaurantName: "Green Leaf Cafe",
      rating: 5,
      comment: "Cleanest cafe on campus. The grilled chicken wrap is my daily go-to.",
    },
    {
      studentEmail: "nusrat@campus.edu",
      restaurantName: "Mayer Doa Hotel & Mess",
      rating: 4,
      comment: "Very cheap student package and generous portions, though hygiene needs work.",
    },
  ];

  for (const seed of reviewSeeds) {
    const student = userMap.get(seed.studentEmail);
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!student || !restaurant) continue;

    await Review.findOneAndUpdate(
      { student_id: student._id, restaurant_id: restaurant._id },
      {
        rating: seed.rating,
        comment: seed.comment,
        moderation_status: "visible",
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  for (const restaurant of restaurantMap.values()) {
    const stats = await Review.aggregate([
      { $match: { restaurant_id: restaurant._id, moderation_status: "visible" } },
      { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    if (stats.length) {
      await Restaurant.updateOne(
        { _id: restaurant._id },
        {
          rating_average: Math.round(stats[0].average * 10) / 10,
          rating_count: stats[0].count,
        },
      );
    }
  }
  console.log("[seed] reviews synced");

  /* --------------------------------- offers ------------------------------- */
  const offerSeeds = [
    {
      restaurantName: "Campus Dine Restaurant",
      title: "Student Lunch Hour 15% Off",
      description: "Show your student ID between 1 PM and 3 PM and get 15% off any rice plate.",
      discount_percent: 15,
      daysValid: 21,
    },
    {
      restaurantName: "Green Leaf Cafe",
      title: "Buy 1 Get 1 Smoothie",
      description: "Every Wednesday, buy one protein smoothie and get a second one free.",
      discount_percent: 50,
      daysValid: 14,
    },
    {
      restaurantName: "Mayer Doa Hotel & Mess",
      title: "Weekly Mess Package",
      description: "Pre-book 7 lunches and save BDT 100 on the total bill.",
      discount_percent: 12,
      daysValid: 30,
    },
  ];

  for (const seed of offerSeeds) {
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!restaurant) continue;

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + seed.daysValid);

    await Offer.findOneAndUpdate(
      { restaurant_id: restaurant._id, title: seed.title },
      {
        restaurant_id: restaurant._id,
        title: seed.title,
        description: seed.description,
        discount_percent: seed.discount_percent,
        valid_until: validUntil,
        is_active: true,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }
  console.log("[seed] offers synced");

  /* --------------------------------- photos -------------------------------- */
  const photoSeeds = [
    { restaurantName: "Campus Dine Restaurant", url: "/uploads/seed-food-01.png", caption: "Kacchi biryani straight out of the handi" },
    { restaurantName: "Campus Dine Restaurant", url: "/uploads/seed-food-05.png", caption: "Daily rice and curry plate" },
    { restaurantName: "Green Leaf Cafe", url: "/uploads/seed-food-03.png", caption: "Salad bowls prepped every morning" },
    { restaurantName: "Green Leaf Cafe", url: "/uploads/seed-food-06.png", caption: "Fresh smoothie counter" },
    { restaurantName: "Mayer Doa Hotel & Mess", url: "/uploads/seed-food-05.png", caption: "Student lunch package" },
    { restaurantName: "Bismillah Biryani & Kabab", url: "/uploads/seed-food-02.png", caption: "Charcoal grilled kabab" },
  ];

  for (const seed of photoSeeds) {
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!restaurant) continue;
    await FoodPhoto.findOneAndUpdate(
        { restaurant_id: restaurant._id, file_url: seed.url },
        {
          restaurant_id: restaurant._id,
          uploaded_by: restaurant.owner_id,
          file_url: seed.url,
          caption: seed.caption,
          is_approved: true,
        },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }
  console.log("[seed] food photos synced");

  /* --------------------------------- posts --------------------------------- */
  const postSeeds = [
    {
      restaurantName: "Campus Dine Restaurant",
      daysAgo: 1,
      body: "Lunch special today: chicken kacchi biryani with a free lemon iced tea for the first 40 students. Kitchen is open for viewing as always.",
      media: ["/uploads/seed-food-01.png", "/uploads/seed-food-06.png"],
    },
    {
      restaurantName: "Campus Dine Restaurant",
      daysAgo: 6,
      body: "Our new digital menu is live on Campus Foodies. Order at the counter and skip the queue.",
      media: ["/uploads/seed-food-05.png"],
    },
    {
      restaurantName: "Green Leaf Cafe",
      daysAgo: 2,
      body: "Mango season is here. The mango protein smoothie is back on the menu this week.",
      media: ["/uploads/seed-food-06.png"],
    },
    {
      restaurantName: "Green Leaf Cafe",
      daysAgo: 9,
      body: "Fresh salad prep each morning. Ask the counter staff for the allergen sheet any time.",
      media: ["/uploads/seed-food-03.png"],
    },
    {
      restaurantName: "Mayer Doa Hotel & Mess",
      daysAgo: 3,
      body: "Weekly mess package is open for booking. Seven lunches for the price of six.",
      media: ["/uploads/seed-food-05.png"],
    },
  ];

  for (const seed of postSeeds) {
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!restaurant) continue;

    const exists = await Post.findOne({
      restaurant_id: restaurant._id,
      body: seed.body,
    });
    if (exists) continue;

    await Post.create({
      restaurant_id: restaurant._id,
      author_id: restaurant.owner_id,
      body: seed.body,
      media: seed.media.map((url) => ({
        url,
        type: "image",
        original_name: url.split("/").pop(),
      })),
      is_published: true,
      createdAt: daysAgo(seed.daysAgo),
      updatedAt: daysAgo(seed.daysAgo),
    });
  }
  console.log("[seed] posts synced");

  /* ----------------------------- notifications ----------------------------- */
  const notificationSeeds = [
    {
      ownerEmail: "owner@campus.edu",
      restaurantName: "Campus Dine Restaurant",
      type: "review",
      title: "New 5-star review for Campus Dine Restaurant",
      body: "Fast service and the biryani is consistently good.",
      link: "/owner/reviews",
      is_read: false,
      daysAgo: 1,
    },
    {
      ownerEmail: "owner@campus.edu",
      restaurantName: "Green Leaf Cafe",
      type: "inspection",
      title: "Inspection passed: Green Leaf Cafe",
      body: "Score 95/100 earned Grade A: Safe.",
      link: "/owner/safety",
      is_read: false,
      daysAgo: 2,
    },
    {
      ownerEmail: "owner2@campus.edu",
      restaurantName: "Mayer Doa Hotel & Mess",
      type: "complaint",
      title: "New complaint on Mayer Doa Hotel & Mess",
      body: "A student reported a hygiene concern. Monitoring team is verifying.",
      link: "/owner/complaints",
      is_read: false,
      daysAgo: 2,
    },
    {
      ownerEmail: "owner2@campus.edu",
      restaurantName: "Bismillah Biryani & Kabab",
      type: "approval",
      title: "Bismillah Biryani & Kabab is awaiting admin review",
      body: "Your registration was submitted successfully. You will be notified once an admin decides.",
      link: "/owner",
      is_read: true,
      daysAgo: 5,
    },
  ];

  for (const seed of notificationSeeds) {
    const owner = userMap.get(seed.ownerEmail);
    const restaurant = restaurantMap.get(seed.restaurantName);
    if (!owner) continue;

    const exists = await Notification.findOne({ recipient_id: owner._id, title: seed.title });
    if (exists) continue;

    await Notification.create({
      recipient_id: owner._id,
      restaurant_id: restaurant?._id,
      type: seed.type,
      title: seed.title,
      body: seed.body,
      link: seed.link,
      is_read: seed.is_read,
      read_at: seed.is_read ? daysAgo(seed.daysAgo) : undefined,
      createdAt: daysAgo(seed.daysAgo),
      updatedAt: daysAgo(seed.daysAgo),
    });
  }
  console.log("[seed] notifications synced");

  /* ------------------------------ profile views ---------------------------- */
  for (const [name, restaurant] of restaurantMap) {
    const views = name === "Campus Dine Restaurant" ? 148 : name === "Green Leaf Cafe" ? 96 : 42;
    await Restaurant.updateOne({ _id: restaurant._id }, { view_count: views });
  }

  /* ------------------------------- summary -------------------------------- */
  const counts = {
    users: await User.countDocuments(),
    restaurants: await Restaurant.countDocuments(),
    menu_items: await MenuItem.countDocuments(),
    reviews: await Review.countDocuments(),
    complaints: await Complaint.countDocuments(),
    inspections: await Inspection.countDocuments(),
    offers: await Offer.countDocuments(),
    suppliers: await Supplier.countDocuments(),
        posts: await Post.countDocuments(),
        notifications: await Notification.countDocuments(),
        food_photos: await FoodPhoto.countDocuments(),
  };

  console.log("\n[seed] done:", counts);
  console.log(`[seed] demo password for every seeded account: ${DEMO_PASSWORD}`);
  console.log("[seed] logins:");
  users.forEach((user) => console.log(`  - ${user.role.padEnd(10)} ${user.email}`));
}

run()
  .catch((error) => {
    console.error("[seed] failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
    await mongoose.disconnect().catch(() => {});
  });