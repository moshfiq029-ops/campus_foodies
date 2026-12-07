const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Frontend & Uploaded Images
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// MySQL Connection Pool
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "campus_foodies",
  waitForConnections: true,
  connectionLimit: 10,
});

// Multer Setup for Photo Uploads (Food & Complaint Evidence)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(file.originalname);
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

// ==========================================
// 1. AUTHENTICATION ROUTES (Register & Login)
// ==========================================

// Register User (All 4 Roles)
app.post("/api/register", async (req, res) => {
  try {
    const {
      role,
      full_name,
      phone,
      email,
      password,
      student_id,
      department,
      restaurant_name,
      trade_license,
      location_gate,
      staff_id,
      secret_code,
    } = req.body;

    // Verify Authority Secret Code for Monitoring Team & Admin
    if (
      (role === "monitoring" || role === "admin") &&
      secret_code !== process.env.AUTHORITY_SECRET_CODE
    ) {
      return res
        .status(403)
        .json({ success: false, message: "Invalid Authority Secret Code!" });
    }

    // Check if email already exists
    const [existing] = await db.query(
      "SELECT user_id FROM users WHERE email = ?",
      [email],
    );
    if (existing.length > 0) {
      return res
        .status(400)
        .json({ success: false, message: "Email already registered!" });
    }

    const password_hash = await bcrypt.hash(password, 10);

    // Insert into users table
    const [userResult] = await db.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, student_id, department, staff_id) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        full_name,
        email,
        phone,
        password_hash,
        role,
        student_id || null,
        department || null,
        staff_id || null,
      ],
    );

    // If Restaurant Owner, also create pending restaurant profile
    if (role === "owner") {
      await db.query(
        `INSERT INTO restaurants (owner_id, restaurant_name, trade_license, location_gate, approval_status) 
                 VALUES (?, ?, ?, ?, 'pending')`,
        [userResult.insertId, restaurant_name, trade_license, location_gate],
      );
    }

    res.status(201).json({
      success: true,
      message:
        role === "owner"
          ? "Restaurant registered! Status: PENDING University Admin approval."
          : "Account created successfully! Please log in.",
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ success: false, message: "Server error during registration." });
  }
});

// Login User
app.post("/api/login", async (req, res) => {
  try {
    const { role, email, password } = req.body;
    const [users] = await db.query(
      "SELECT * FROM users WHERE email = ? AND role = ?",
      [email, role],
    );

    if (users.length === 0) {
      return res
        .status(401)
        .json({
          success: false,
          message: "Invalid credentials or wrong user role selected.",
        });
    }

    const user = users[0];
    if (user.account_status === "suspended") {
      return res
        .status(403)
        .json({
          success: false,
          message: "Account suspended by University Authority.",
        });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Incorrect password." });
    }

    const token = jwt.sign(
      { user_id: user.user_id, role: user.role, name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.json({
      success: true,
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        role: user.role,
        email: user.email,
      },
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ success: false, message: "Server error during login." });
  }
});

// ==========================================
// 2. STUDENT PORTAL ROUTES
// ==========================================

// Get All Approved Restaurants
app.get("/api/restaurants", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT r.*, u.full_name AS owner_name, u.phone 
             FROM restaurants r 
             JOIN users u ON r.owner_id = u.user_id 
             WHERE r.approval_status = 'approved'`,
    );
    res.json({ success: true, restaurants: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Submit Complaint with Evidence Photo
app.post(
  "/api/complaints",
  upload.single("evidence_photo"),
  async (req, res) => {
    try {
      const { student_id, restaurant_id, issue_category, details } = req.body;
      const ticket_code = "CMP-" + Date.now().toString().slice(-6);
      const photo_path = req.file ? `/uploads/${req.file.filename}` : null;

      await db.query(
        `INSERT INTO complaints (ticket_code, student_id, restaurant_id, issue_category, details, evidence_photo) 
             VALUES (?, ?, ?, ?, ?, ?)`,
        [
          ticket_code,
          student_id,
          restaurant_id,
          issue_category,
          details,
          photo_path,
        ],
      );

      res
        .status(201)
        .json({
          success: true,
          ticket_code,
          message: "Complaint sent directly to University Monitoring Team!",
        });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// ==========================================
// 3. RESTAURANT OWNER ROUTES
// ==========================================

// Add Menu Item with Food Photo
app.post("/api/menu", upload.single("food_photo"), async (req, res) => {
  try {
    const { restaurant_id, food_name, price } = req.body;
    const photo_url = req.file ? `/uploads/${req.file.filename}` : null;

    await db.query(
      `INSERT INTO menu_items (restaurant_id, food_name, price, photo_url) VALUES (?, ?, ?, ?)`,
      [restaurant_id, food_name, price, photo_url],
    );
    res.status(201).json({ success: true, message: "Menu item published!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Register Food Supplier / Vendor
app.post("/api/suppliers", async (req, res) => {
  try {
    const { restaurant_id, category, supplier_name, contact_license } =
      req.body;
    await db.query(
      `INSERT INTO suppliers (restaurant_id, category, supplier_name, contact_license) VALUES (?, ?, ?, ?)`,
      [restaurant_id, category, supplier_name, contact_license],
    );
    res
      .status(201)
      .json({
        success: true,
        message: "Supplier registered for authority audit!",
      });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// 4. MONITORING TEAM & ADMIN ROUTES
// ==========================================

// Submit Field Inspection & Update Safety Grade
app.post("/api/inspections", async (req, res) => {
  try {
    const {
      restaurant_id,
      officer_id,
      kitchen_score,
      storage_score,
      decision_status,
      remarks,
    } = req.body;
    const total_score = Number(kitchen_score) + Number(storage_score);

    await db.query(
      `INSERT INTO inspections (restaurant_id, officer_id, kitchen_score, storage_score, total_score, decision_status, remarks) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        restaurant_id,
        officer_id,
        kitchen_score,
        storage_score,
        total_score,
        decision_status,
        remarks,
      ],
    );

    await db.query(
      `UPDATE restaurants SET hygiene_score = ?, safety_status = ?, last_inspected = CURDATE() WHERE restaurant_id = ?`,
      [total_score, decision_status, restaurant_id],
    );

    res.json({
      success: true,
      message: "Inspection recorded and public safety status updated!",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Admin: Approve or Reject Restaurant
app.patch("/api/admin/restaurants/:id", async (req, res) => {
  try {
    const { status } = req.body; // 'approved' or 'rejected'
    await db.query(
      "UPDATE restaurants SET approval_status = ? WHERE restaurant_id = ?",
      [status, req.params.id],
    );
    res.json({
      success: true,
      message: `Restaurant status updated to ${status.toUpperCase()}`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`CampusSafeFood Server running on http://localhost:${PORT}`);
});
