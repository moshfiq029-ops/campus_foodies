-- 1. Create Database
CREATE DATABASE IF NOT EXISTS campus_foodies;
USE campus_foodies;

-- 2. Users Table (All 4 Roles: student, owner, monitoring, admin)
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'owner', 'monitoring', 'admin') NOT NULL,
    student_id VARCHAR(30) NULL,       -- Only for students
    department VARCHAR(50) NULL,       -- Only for students
    staff_id VARCHAR(30) NULL,         -- Only for monitoring/admin
    account_status ENUM('active', 'suspended') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Restaurants Table (Linked to Restaurant Owner)
CREATE TABLE restaurants (
    restaurant_id INT AUTO_INCREMENT PRIMARY KEY,
    owner_id INT NOT NULL,
    restaurant_name VARCHAR(120) NOT NULL,
    trade_license VARCHAR(60) NOT NULL,
    location_gate VARCHAR(150) NOT NULL,
    map_coordinates VARCHAR(100) DEFAULT '23.876895, 90.317569',
    approval_status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    safety_status ENUM('Grade A: Safe', 'Under Observation', 'Suspended') DEFAULT 'Under Observation',
    hygiene_score INT DEFAULT 70,
    last_inspected DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 4. Menu Items & Food Photos Table
CREATE TABLE menu_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    restaurant_id INT NOT NULL,
    food_name VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    photo_url VARCHAR(255) NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id) ON DELETE CASCADE
);

-- 5. Food Suppliers / Raw Material Vendors Table
CREATE TABLE suppliers (
    supplier_id INT AUTO_INCREMENT PRIMARY KEY,
    restaurant_id INT NOT NULL,
    category VARCHAR(60) NOT NULL,
    supplier_name VARCHAR(120) NOT NULL,
    contact_license VARCHAR(100) NOT NULL,
    audit_status ENUM('Pending Check', 'Verified', 'Flagged') DEFAULT 'Pending Check',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id) ON DELETE CASCADE
);

-- 6. Daily Offers & Discounts Table
CREATE TABLE offers (
    offer_id INT AUTO_INCREMENT PRIMARY KEY,
    restaurant_id INT NOT NULL,
    offer_title VARCHAR(150) NOT NULL,
    valid_until VARCHAR(60) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id) ON DELETE CASCADE
);

-- 7. Student Complaints & Evidence Table
CREATE TABLE complaints (
    complaint_id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_code VARCHAR(30) NOT NULL UNIQUE,
    student_id INT NOT NULL,
    restaurant_id INT NOT NULL,
    issue_category VARCHAR(100) NOT NULL,
    details TEXT NOT NULL,
    evidence_photo VARCHAR(255) NULL,
    status ENUM('Pending Verification', 'Under Inspection', 'Resolved', 'Dismissed') DEFAULT 'Pending Verification',
    authority_note TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id) ON DELETE CASCADE
);

-- 8. Field Inspections Table (Conducted by Monitoring Team)
CREATE TABLE inspections (
    inspection_id INT AUTO_INCREMENT PRIMARY KEY,
    restaurant_id INT NOT NULL,
    officer_id INT NOT NULL,
    kitchen_score INT NOT NULL,
    storage_score INT NOT NULL,
    total_score INT NOT NULL,
    decision_status ENUM('Grade A: Safe', 'Under Observation', 'Suspended') NOT NULL,
    remarks TEXT NOT NULL,
    inspected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id) ON DELETE CASCADE,
    FOREIGN KEY (officer_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 9. Public Reviews & Ratings Table
CREATE TABLE reviews (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    restaurant_id INT NOT NULL,
    rating INT CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id) ON DELETE CASCADE
);