# Campus Foodies — REST API Reference

Base URL: `http://localhost:5000/api`
All responses use the envelope `{ success, message?, data }`. Errors return
`{ success: false, message }` with an HTTP status of `400`, `401`, `403`, `404`,
`409` (conflict) or `500`.

Authentication is a signed JWT sent as `Authorization: Bearer <token>`.

Roles: `student`, `owner`, `monitoring`, `admin`.

---

## 1. Auth — `/api/auth`

| Method | Path | Role | Body / Query | Notes |
| ------ | ---- | ---- | ------------ | ----- |
| POST | `/register` | public | `role`, `full_name`, `email`, `phone`, `password` + role extras | Returns `{ user, token }` |
| POST | `/login` | public | `email`, `password` | Suspended accounts get `403` |
| GET | `/authority-check` | public | `?code=` | Returns `{ valid: boolean }` |
| GET | `/me` | any signed-in | — | Returns `{ user }` |
| PATCH | `/me` | any signed-in | `full_name?`, `phone?`, `department?` | Returns `{ user }` |
| PATCH | `/password` | any signed-in | `current_password`, `new_password` | Returns `{ user, token }`; tokens issued before the change get `401` |
| PATCH | `/email` | any signed-in | `email`, `current_password` | Returns `{ user, token }`; `409` if the address is taken |
| DELETE | `/account` | any signed-in | `password` | Owners must delete their outlets first (`400`) |

### Registration extras per role

| Role | Required extras |
| ---- | --------------- |
| `student` | `student_id`, and optionally `department` |
| `owner` | `staff_id` (trade / NID number) |
| `monitoring` | `staff_id`, `authority_code` |
| `admin` | `staff_id`, `authority_code` |

`authority_code` must equal `AUTHORITY_SECRET_CODE` (`UNI-AUTH-2026` by default).

### Public user shape (`User.toPublicJSON`)

```json
{
  "_id": "…",
  "full_name": "…",
  "email": "…",
  "phone": "…",
  "role": "student",
  "student_id": "…",
  "department": "…",
  "staff_id": null,
  "account_status": "active",
  "created_at": "2026-01-01T00:00:00.000Z"
}
```

> There is no `name` or `createdAt` field — use `full_name` and `created_at`.

---

## 2. Dashboards — `/api/dashboard`

| Method | Path | Role | Response `data` |
| ------ | ---- | ---- | --------------- |
| GET | `/public` | public | `{ restaurants:{approved,safe,observed,suspended}, complaints:{total,resolved}, top_rated[] }` |
| GET | `/student` | student | `{ restaurants[], my_complaints[], my_reviews[], complaint_status:{status→count}, my_rating_average }` |
| GET | `/owner` | owner | `{ restaurants[], stats|null, recent_complaints[], inspections[], offers[] }` |
| GET | `/monitoring` | monitoring, admin | `{ complaints:{pending,under_inspection,resolved,dismissed}, inspections:{mine,total}, restaurants:{grade_a,under_observation,suspended}, evidence:{awaiting_verification} }` |

`stats` on the owner dashboard is produced by `statsService.buildOwnerStats`:

```json
{
  "menu_items": 0,
  "reviews": 0,
  "complaints": { "total": 0, "open": 0 },
  "active_offers": 0,
  "suppliers": 0,
  "inspections": 0,
  "safety": [],
  "posts": 0,
  "profile_views": 0,
  "rating_average": 0,
  "rating_count": 0
}
```

---

## 3. Restaurants — `/api/restaurants`

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| GET | `/` | public (`optionalAuth`) | Anonymous + students see `approved` only; owners see their own; authority sees all |
| GET | `/gates` | public | `{ gates: string[] }` |
| POST | `/` | owner, admin | multipart, file field **`photo`** |
| GET | `/:id` | public | Returns `{ restaurant, menu, reviews, offers, inspections, safety }` |
| PATCH | `/:id` | owner, admin | multipart, file field **`photo`** |
| DELETE | `/:id` | owner, admin | Cascades menu/reviews/offers/inspections/safety; complaints → `Dismissed` |
| PATCH | `/:id/location` | owner, admin | `{ map_coordinates, location_gate? }` |
| PATCH | `/:id/media/:slot` | owner, admin | `slot` = `cover` or `profile`; multipart field **`photo`**, or JSON `{ remove: true }`. A new or removed cover resets `cover_position` |
| PATCH | `/:id/cover-position` | owner, admin | `{ cover_position: "50% 30%" }` (two percentages, clamped to 0–100). Needs a cover photo. Presentation only: approval is unchanged |
| GET | `/:id/safety` | public | `{ restaurant, inspections[], safety, open_complaints }` |
| GET | `/:id/safety-records` | owner, monitoring, admin | Food-safety record |
| GET | `/:id/menu` | public | `{ menu[] }` |
| POST | `/:id/menu` | owner, admin | multipart, file field **`photo`** |
| GET | `/:id/reviews` | public | `{ reviews[] }` (visible only) |
| POST | `/:id/reviews` | student | `{ rating, comment }` |
| GET | `/:id/offers` | public | `?live=true` restricts to active + unexpired |
| POST | `/:id/offers` | owner, admin | `{ title, description, discount_percent, valid_until, is_active }` |
| GET | `/:id/photos` | public | Approved photos only |
| POST | `/:id/photos` | any signed-in | multipart, file field **`photo`**; new photos are unapproved |
| GET | `/:id/suppliers` | owner, monitoring, admin | `{ suppliers[] }` |
| POST | `/:id/suppliers` | owner, admin | `{ supplier_name, category, contact_license }` |

### `GET /restaurants` query parameters

| Param | Values |
| ----- | ------ |
| `search` | Free text over name / gate / address |
| `gate` | Exact `location_gate` |
| `safety_status` | `Grade A: Safe` \| `Under Observation` \| `Suspended` |
| `approval_status` | `pending` \| `approved` \| `rejected` (authority only) — **not** `status` |
| `owner_id` | ObjectId (authority only) |
| `sort` | `rating` (default) \| `hygiene` \| `newest` \| `name` |
| `page`, `limit` | Defaults `1` / `50`, `limit` capped at 100 |

Response: `{ restaurants[], pagination:{ page, limit, total, pages } }`

### `POST /restaurants` fields

`restaurant_name` (3–80, required), `trade_license` (≤80, required),
`location_gate` (≤80, required), `description` (≤600), `address` (≤200),
`contact_phone` (≤30), `opening_hours` (≤80), `map_coordinates` (≤60),
`photo` (file).

New outlets are created with `approval_status: "pending"`,
`safety_status: "Under Observation"` and `hygiene_score: 70`, plus an
auto-generated food-safety record.

---

## 4. Menu items — `/api/menu`

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| PATCH | `/:id` | owner, admin | multipart, file field **`photo`** |
| DELETE | `/:id` | owner, admin | |

Fields: `food_name` (2–80), `category` (food category enum), `price`
(1–100000), `description` (≤400), `is_available` (boolean), `photo`.

---

## 5. Complaints — `/api/complaints`

All routes require a signed-in caller.

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| GET | `/` | any signed-in | Scoped by role; `?status=`, `?category=`, `?restaurant_id=`, `?search=` |
| GET | `/stats` | any signed-in | `{ by_status: {status→count}, total }` — key is **`by_status`** |
| GET | `/track/:ticketCode` | any signed-in | Public-style ticket lookup |
| POST | `/` | student | multipart, file field **`evidence`** |
| GET | `/:id` | any signed-in | `{ complaint, evidence }` |
| PATCH | `/:id/status` | monitoring, admin | `{ status, authority_note? }` |
| DELETE | `/:id` | owner of the ticket or admin | Student may delete only while `Pending Verification` |
| POST | `/:complaintId/evidence` | any signed-in | multipart, file field **`evidence`** |

### Create fields

`restaurant_id` (ObjectId), `issue_category` (enum), `details` (10–1500),
`evidence` (optional file). A student may hold at most **3 open** complaints
per restaurant.

Categories: `Stale / Spoiled Food`, `Unhygienic Kitchen`, `Overcharging`,
`Foreign Object in Food`, `Other`.

### Status transition rules

```
Pending Verification → Under Inspection | Dismissed
Under Inspection     → Resolved | Dismissed | Pending Verification
Resolved             → Under Inspection
Dismissed            → Pending Verification
```

---

## 6. Inspections — `/api/inspections`

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| POST | `/` | monitoring, admin | multipart, file field **`evidence`** |
| GET | `/` | any signed-in | `?restaurant_id=`, `?officer_id=`, `?decision_status=` |
| GET | `/:id` | any signed-in | `{ inspection }` |

### Create fields

`restaurant_id`, `kitchen_score` (0–50), `storage_score` (0–50),
`remarks` (10–1500), `inspection_type?`, `complaint_id?`,
`decision_status?`, `authority_note?`, `evidence` (file).

`total_score = kitchen_score + storage_score`. The resulting grade comes from
`gradeFromScore()` unless `decision_status` overrides it:

| Total | Grade |
| ----- | ----- |
| ≥ 80 | `Grade A: Safe` |
| ≥ 60 | `Under Observation` |
| < 60 | `Suspended` |

---

## 7. Evidence — `/api/evidence`

| Method | Path | Role |
| ------ | ---- | ---- |
| GET | `/` | monitoring, admin |
| PATCH | `/:id/verify` | monitoring, admin |
| DELETE | `/:id` | uploader or admin |

`PATCH /:id/verify` body: `{ verification_status, verification_note? }`.

---

## 8. Offers — `/api/offers`

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| GET | `/` | public | Live offers of approved outlets, max 50, sorted by discount desc |
| GET | `/:id` | public | |
| PATCH | `/:id` | owner, admin | |
| DELETE | `/:id` | owner, admin | |

Fields: `title` (3–100), `description` (≤400), `discount_percent` (0–100),
`valid_until` (**must be a future date**), `is_active`.

---

## 9. Suppliers — `/api/suppliers`

| Method | Path | Role |
| ------ | ---- | ---- |
| GET | `/` | monitoring, admin |
| PATCH | `/:id` | owner, admin |
| PATCH | `/:id/audit` | monitoring, admin |
| DELETE | `/:id` | owner, admin |

Fields: `supplier_name` (2–100), `category` (supply category enum),
`contact_license` (≤120) — **not** `contact_phone`. New rows start with
`audit_status: "Pending Check"`; only the monitoring team or an admin can
change the audit status. Categories: `Poultry & Meat`, `Cooking Oil & Spices`,
`Rice & Grains`, `Drinking Water Jar`, `Fresh Vegetables`, `Other`.

---

## 10. Photos — `/api/photos`

| Method | Path | Role |
| ------ | ---- | ---- |
| DELETE | `/:id` | uploader or admin |
| PATCH | `/:id/approval` | admin |

`PATCH /:id/approval` body: `{ is_approved: boolean }`.

---

## 11. Reviews — `/api/reviews`

| Method | Path | Role |
| ------ | ---- | ---- |
| PATCH | `/:id` | author (student) |
| DELETE | `/:id` | author or admin |
| PATCH | `/:id/reply` | owner, admin — body `{ owner_reply }` |
| PATCH | `/:id/moderation` | admin |

---

## 12. Admin — `/api/admin`

Every route requires the `admin` role.

| Method | Path | Notes |
| ------ | ---- | ----- |
| GET | `/stats` | `{ restaurants:{…}, users:{…}, complaints:{…}, reviews:{total}, inspections:{total} }` |
| GET | `/reports` | `{ safety_breakdown[], most_complained[], top_rated[], gate_breakdown[], recent_inspections[] }` |
| GET | `/restaurants` | `?approval_status=` |
| PATCH | `/restaurants/:id/approval` | `{ approval_status, approval_note? }` |
| PATCH | `/restaurants/:id/safety` | `{ safety_status, hygiene_score?, reason? }` |
| GET | `/users` | `?role=`, `?search=`, `?account_status=` |
| POST | `/users` | `{ full_name, email, phone, password, role, staff_id, department? }` — role limited to `monitoring` \| `admin` |
| PATCH | `/users/:id/role` | `{ role }` |
| PATCH | `/users/:id/status` | `{ account_status }` |
| DELETE | `/users/:id` | |
| GET | `/settings` | `{ auto_approve_restaurants, require_evidence_for_complaint, public_safety_board, maintenance_mode }` |
| PUT | `/settings` | Same four booleans |

`GET /admin/stats` shape:

```json
{
  "restaurants": { "total": 0, "approved": 0, "pending": 0, "rejected": 0, "grade_a": 0, "under_observation": 0, "suspended": 0 },
  "users": { "students": 0, "owners": 0, "monitoring": 0, "admins": 0, "suspended": 0, "total": 0 },
  "complaints": { "total": 0, "open": 0, "resolved": 0, "dismissed": 0 },
  "reviews": { "total": 0 },
  "inspections": { "total": 0 }
}
```

> **Known limitation:** admin settings are held in memory only and reset to
> their defaults whenever the API restarts.

---

## 13. Chatbot — `/api/chatbot`

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| GET | `/status` | public | `{ external_ai_enabled, provider, capabilities[] }` |
| POST | `/message` | any signed-in | `{ message, session_key }` |
| GET | `/history` | any signed-in | `?session_key=` |
| DELETE | `/history` | any signed-in | `?session_key=` |

The assistant always computes a rule-based answer from live database data.
An external provider is only called when `CHATBOT_API_URL` **and**
`CHATBOT_API_KEY` are set.

---

## 14. Static uploads

Uploaded files are served from `/uploads/<filename>` on the API origin, with
`X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`.

- Images: JPEG, PNG, WebP, GIF up to `UPLOAD_MAX_FILE_SIZE_MB` (default `5`).
- Post media also accepts MP4, WebM, QuickTime and Ogg video up to
  `UPLOAD_MAX_VIDEO_SIZE_MB` (default `25`), at most `UPLOAD_MAX_POST_MEDIA` (default `6`) files.
- Each file's leading bytes must match its declared type, and the stored extension is
  derived from that type (never from the client file name). A mismatch returns `400`.
- When a request fails for any reason, every file it uploaded is deleted.

---

## 15. Verification

`npm run test:api` (or `node backend/scripts/api-test.js`) exercises 218
checks across every endpoint above and exits non-zero if any check fails.
It reads `API_URL` (default `http://localhost:5000/api`) and
`SEED_PASSWORD` (default `Campus@123`).
