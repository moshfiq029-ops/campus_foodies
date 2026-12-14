export const SAFETY_GRADES = ["Grade A: Safe", "Under Observation", "Suspended"];

export const GRADE_STYLES = {
  "Grade A: Safe": {
    badge: "badge-safe",
    dot: "bg-emerald-500",
    text: "text-emerald-700",
    bar: "bg-emerald-500",
    ring: "ring-emerald-200",
  },
  "Under Observation": {
    badge: "badge-warn",
    dot: "bg-amber-500",
    text: "text-amber-700",
    bar: "bg-amber-500",
    ring: "ring-amber-200",
  },
  Suspended: {
    badge: "badge-danger",
    dot: "bg-rose-500",
    text: "text-rose-700",
    bar: "bg-rose-500",
    ring: "ring-rose-200",
  },
};

export const COMPLAINT_STATUSES = [
  "Pending Verification",
  "Under Inspection",
  "Resolved",
  "Dismissed",
];

export const COMPLAINT_STATUS_STYLES = {
  "Pending Verification": "badge-warn",
  "Under Inspection": "badge-info",
  Resolved: "badge-safe",
  Dismissed: "badge-neutral",
};

export const APPROVAL_STATUS_STYLES = {
  approved: "badge-safe",
  pending: "badge-warn",
  rejected: "badge-danger",
};

export const COMPLAINT_CATEGORIES = [
  "Stale / Spoiled Food",
  "Unhygienic Kitchen",
  "Overcharging",
  "Foreign Object in Food",
  "Other",
];

export const FOOD_CATEGORIES = [
  "Rice & Biryani",
  "Snacks & Fast Food",
  "Breakfast",
  "Beverages",
  "Dessert",
  "Combo Package",
  "Other",
];

export const SUPPLY_CATEGORIES = [
  "Poultry & Meat",
  "Cooking Oil & Spices",
  "Rice & Grains",
  "Drinking Water Jar",
  "Fresh Vegetables",
  "Other",
];

export const AUDIT_STATUSES = ["Pending Check", "Verified", "Flagged"];

export const AUDIT_STATUS_STYLES = {
  Verified: "badge-safe",
  "Pending Check": "badge-warn",
  Flagged: "badge-danger",
};

export const ROLES = [
  { value: "student", label: "Student", description: "Browse outlets, file grievances, review food" },
  { value: "owner", label: "Restaurant Owner", description: "Manage your outlet, menu, vendors and offers" },
  {
    value: "monitoring",
    label: "Monitoring Team",
    description: "Verify evidence and conduct hygiene inspections",
  },
  { value: "admin", label: "Administrator", description: "Approve outlets, manage users and system settings" },
];

export const ROLE_LABELS = {
  student: "Student",
  owner: "Restaurant Owner",
  monitoring: "Monitoring Team",
  admin: "Administrator",
};

export const GATES = [
  "Main Gate",
  "North Gate",
  "South Gate",
  "Food Court",
  "Library Area",
  "Gate 1",
  "Gate 2",
  "Gate 3",
];

export const gradeStyle = (grade) => GRADE_STYLES[grade] || GRADE_STYLES["Under Observation"];
export const complaintStatusStyle = (status) => COMPLAINT_STATUS_STYLES[status] || "badge-neutral";
export const approvalStatusStyle = (status) => APPROVAL_STATUS_STYLES[status] || "badge-neutral";
export const auditStatusStyle = (status) => AUDIT_STATUS_STYLES[status] || "badge-neutral";