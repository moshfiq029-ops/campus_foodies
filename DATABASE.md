# Campus Foodies — Database Reference

MongoDB database: `campus_foodies` (see `MONGO_URI` in `backend/.env`).
Every collection is modelled with Mongoose in `backend/models/`.

---

## Entity relationships

```mermaid
erDiagram
    User ||--o{ Restaurant : "owns (owner_id)"
    User ||--o{ Review : "writes (student_id)"
    User ||--o{ Complaint : "files (student_id)"
    User ||--o{ Evidence : "submits (submitted_by)"
    User ||--o{ Inspection : "conducts (officer_id)"
    User ||--o{ Supplier : "audits (audited_by)"
    User ||--o{ FoodPhoto : "uploads (uploaded_by)"
    User ||--o{ ChatbotMessage : "session (user_id)"
    User ||--o{ Restaurant : "reviews approval (reviewed_by)"

    Restaurant ||--o{ MenuItem : "has"
    Restaurant ||--o{ Review : "receives"
    Restaurant ||--o{ Complaint : "receives"
    Restaurant ||--o{ Offer : "publishes"
    Restaurant ||--o{ Supplier : "sources from"
    Restaurant ||--o{ FoodPhoto : "gallery"
    Restaurant ||--|| FoodSafetyRecord : "safety snapshot"
    Restaurant ||--o{ Inspection : "inspected"

    Complaint ||--o{ Evidence : "supported by"
    Complaint ||--o{ Inspection : "follow-up"
```

---

## Collections

### `users`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `full_name` | String | required |
| `email` | String | required, unique, lowercased |
| `phone` | String | required |
| `password_hash` | String | required, `select: false`, bcrypt (10 rounds) |
| `role` | String | enum `student` \| `owner` \| `monitoring` \| `admin` |
| `student_id` | String | students |
| `department` | String | students and staff |
| `staff_id` | String | owners (trade/NID) and authority staff |
| `account_status` | String | enum `active` \| `suspended`, default `active` |
| `last_login_at` | Date | set on every successful login |
| `createdAt` / `updatedAt` | Date | from `timestamps: true` |

Indexes: `email` (unique), `role`, `account_status`, `{ email, role }`.
Methods: `setPassword()`, `verifyPassword()`, `toPublicJSON()`.

---

### `restaurants`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `owner_id` | ObjectId → `users` | required |
| `restaurant_name` | String | required |
| `description` | String | default `""` |
| `trade_license` | String | required |
| `location_gate` | String | required — campus gate / zone |
| `address` | String | default `""` |
| `photo_url` | String | `/uploads/<filename>` |
| `cover_photo_url` | String | Profile header cover photo |
| `profile_photo_url` | String | Circular profile picture |
| `cover_position` | String | CSS object-position for the cover, `"X% Y%"`, default `"50% 50%"`; presentation only |
| `view_count` | Number | Profile views by students and visitors, default `0` |
| `map_coordinates` | String | `"lat,lng"`, default `23.876895, 90.317569` |
| `contact_phone` | String | |
| `opening_hours` | String | default `""` |
| `approval_status` | String | enum `pending` \| `approved` \| `rejected`, default `pending` |
| `approval_note` | String | admin's reason |
| `reviewed_by` | ObjectId → `users` | admin who decided |
| `reviewed_at` | Date | |
| `safety_status` | String | enum `Grade A: Safe` \| `Under Observation` \| `Suspended` |
| `hygiene_score` | Number | 0–100, default `70` |
| `last_inspected` | Date | |
| `rating_average` | Number | 0–5, denormalised cache |
| `rating_count` | Number | denormalised cache |
| `complaint_count` | Number | denormalised cache |

Indexes: `owner_id`, `approval_status`, `safety_status`, `location_gate`,
`{ owner_id, restaurant_name }` (unique), text index on
`restaurant_name` + `location_gate` + `address`.

---

### `menuitems`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `food_name` | String | required |
| `description` | String | default `""` |
| `category` | String | enum: `Rice & Biryani`, `Snacks & Fast Food`, `Breakfast`, `Beverages`, `Dessert`, `Combo Package`, `Other` |
| `price` | Number | required, min `1` |
| `photo_url` | String | |
| `is_available` | Boolean | default `true` |

Index: `{ restaurant_id, food_name }` (unique).

---

### `reviews`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `student_id` | ObjectId → `users` | required |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `rating` | Number | required, 1–5 |
| `comment` | String | required |
| `owner_reply` | String | published on the public profile |
| `owner_replied_at` | Date | |
| `moderation_status` | String | enum `visible` \| `hidden`, default `visible` |
| `moderation_note` | String | admin note |

Index: `{ student_id, restaurant_id }` (unique → one review per student per
outlet), `{ restaurant_id, createdAt }`.

Creating, updating or deleting a review recomputes
`restaurants.rating_average` / `rating_count`.

---

### `complaints`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `ticket_code` | String | required, unique, e.g. `CMP-2026-000123` |
| `student_id` | ObjectId → `users` | required |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `issue_category` | String | enum: `Stale / Spoiled Food`, `Unhygienic Kitchen`, `Overcharging`, `Foreign Object in Food`, `Other` |
| `details` | String | required, 10–1500 chars |
| `evidence_photo` | String | inline photo chosen at creation |
| `status` | String | enum `Pending Verification` \| `Under Inspection` \| `Resolved` \| `Dismissed` |
| `verified_by` | ObjectId → `users` | officer who decided |
| `authority_note` | String | |
| `resolved_at` | Date | |

Indexes: `ticket_code` (unique), `student_id`, `restaurant_id`, `status`,
`{ status, createdAt }`.

Business rules: at most **3 open** complaints per student per restaurant; only
the student may delete, and only while `Pending Verification`.

---

### `evidence`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `complaint_id` | ObjectId → `complaints` | required |
| `submitted_by` | ObjectId → `users` | required |
| `file_url` | String | required |
| `file_type` | String | default `image` |
| `caption` | String | default `""` |
| `status` | String | enum `Submitted` \| `Verified` \| `Rejected`, default `Submitted` |
| `verified_by` | ObjectId → `users` | |
| `verified_at` | Date | |
| `verification_note` | String | |

Index: `complaint_id`, `status`.

---

### `inspections`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `officer_id` | ObjectId → `users` | required |
| `complaint_id` | ObjectId → `complaints` | optional link |
| `inspection_type` | String | enum `Routine` \| `Complaint Follow-up` \| `Re-inspection`, default `Routine` |
| `kitchen_score` | Number | required, 0–50 |
| `storage_score` | Number | required, 0–50 |
| `total_score` | Number | required, 0–100 (`kitchen + storage`) |
| `decision_status` | String | enum of the three safety grades |
| `remarks` | String | required, 10–1500 chars |
| `evidence_photo` | String | |
| `inspected_at` | Date | default now |

Index: `restaurant_id`, `officer_id`, `inspected_at`,
`{ restaurant_id, inspected_at }`.

Grading (`gradeFromScore` in `backend/utils/validators.js`): ≥ 80 →
`Grade A: Safe`, ≥ 60 → `Under Observation`, otherwise `Suspended`.
Creating an inspection refreshes the restaurant's `safety_status`,
`hygiene_score` and `last_inspected`, and the matching `FoodSafetyRecord`.

---

### `foodsafetyrecords`

A denormalised one-per-outlet snapshot so students can read a single fast
document.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `restaurant_id` | ObjectId → `restaurants` | required, **unique** |
| `hygiene_score` | Number | default `70` |
| `safety_status` | String | default `Under Observation` |
| `last_inspected` | Date | |
| `inspection_count` | Number | default `0` |
| `last_inspection_id` | ObjectId → `inspections` | |
| `last_remarks` | String | |
| `last_officer_id` | ObjectId → `users` | |
| `open_complaints` | Number | default `0` |

---

### `offers`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `title` | String | required, 3–100 |
| `description` | String | default `""` |
| `discount_percent` | Number | 0–100, default `0` |
| `valid_until` | Date | required, must be in the future |
| `is_active` | Boolean | default `true` |

Index: `restaurant_id`, `valid_until`, `is_active`,
`{ restaurant_id, is_active, valid_until }`.
Virtual: `is_live` (`is_active && valid_until > now`), included in JSON output.

---

### `suppliers`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `category` | String | enum: `Poultry & Meat`, `Cooking Oil & Spices`, `Rice & Grains`, `Drinking Water Jar`, `Fresh Vegetables`, `Other` |
| `supplier_name` | String | required |
| `contact_license` | String | required — contact or licence number |
| `audit_status` | String | enum `Pending Check` \| `Verified` \| `Flagged`, default `Pending Check` |
| `audited_by` | ObjectId → `users` | |
| `audit_note` | String | |

Index: `restaurant_id`, `audit_status`, `{ restaurant_id, supplier_name }`
(unique). Owners cannot self-verify — `audit_status` and `audited_by` are
monitoring-team/admin writes only.

---

### `foodphotos`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `restaurant_id` | ObjectId → `restaurants` | required |
| `uploaded_by` | ObjectId → `users` | required |
| `file_url` | String | required |
| `caption` | String | default `""` |
| `is_approved` | Boolean | default `true` |

Index: `restaurant_id`, `is_approved`, `{ restaurant_id, createdAt }`.
Owner uploads are created unapproved and only appear on the public gallery
once an admin approves them.

---

### `chatbotmessages`

| Field | Type | Notes |
| ----- | ---- | ----- |
| `user_id` | ObjectId → `users` | |
| `session_key` | String | required |
| `role` | String | enum `user` \| `assistant` |
| `content` | String | required |
| `intent` | String | rule-engine intent tag |
| `context_restaurant_id` | ObjectId → `restaurants` | |

Index: `session_key`, `user_id`, `{ session_key, createdAt }`.

---

## Enumerations

| Constant | Source | Values |
| -------- | ------ | ------ |
| Roles | `models/User.js` | `student`, `owner`, `monitoring`, `admin` |
| Account status | `models/User.js` | `active`, `suspended` |
| Approval status | `models/Restaurant.js` | `pending`, `approved`, `rejected` |
| Safety grades | `utils/validators.js` | `Grade A: Safe`, `Under Observation`, `Suspended` |
| Complaint categories | `models/Complaint.js` | 5 values (see above) |
| Complaint statuses | `models/Complaint.js` | 4 values (see above) |
| Evidence status | `models/Evidence.js` | `Submitted`, `Verified`, `Rejected` |
| Food categories | `models/MenuItem.js` | 7 values (see above) |
| Supply categories | `models/Supplier.js` | 6 values (see above) |
| Audit status | `models/Supplier.js` | `Pending Check`, `Verified`, `Flagged` |
| Inspection types | `models/Inspection.js` | `Routine`, `Complaint Follow-up`, `Re-inspection` |

---

## Seeding

`npm run seed` (idempotent) or `npm run seed:fresh` inside `backend/`
(`node scripts/seed.js`, add `--fresh` to drop all collections first).

Seeded accounts all share the password `Campus@123`:

| Email | Role |
| ----- | ---- |
| `student@campus.edu` | student |
| `nusrat@campus.edu` | student |
| `owner@campus.edu` | owner |
| `owner2@campus.edu` | owner |
| `monitoring@campus.edu` | monitoring |
| `admin@campus.edu` | admin |

The seed also creates outlets across several campus gates, menu items, live
offers, reviews, suppliers, inspections, safety records and a spread of
complaints in every status so each dashboard has content on first load.
