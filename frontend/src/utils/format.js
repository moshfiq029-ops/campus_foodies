/** Formats a number as Bangladeshi Taka without trailing .00 */
export function formatMoney(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  return `৳${Number(value).toLocaleString("en-BD", { maximumFractionDigits: 0 })}`;
}

/** "12 Mar 2026" */
export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** "12 Mar 2026, 4:32 PM" */
export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "3 hours ago" style relative label */
export function timeAgo(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return "just now";
  const units = [
    { limit: 3600, div: 60, label: "min" },
    { limit: 86400, div: 3600, label: "hr" },
    { limit: 604800, div: 86400, label: "day" },
    { limit: 2629800, div: 604800, label: "week" },
    { limit: Infinity, div: 2629800, label: "month" },
  ];
  const unit = units.find((item) => seconds < item.limit);
  const amount = Math.floor(seconds / unit.div);
  return `${amount} ${unit.label}${amount > 1 ? "s" : ""} ago`;
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInput(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

/** Builds a Google Maps embed URL from "lat,lng" coordinates. */
export function mapEmbedUrl(coordinates) {
  const coords = coordinates && coordinates.includes(",") ? coordinates : "23.876895, 90.317569";
  const [lat, lng] = coords.split(",").map((part) => part.trim());
  return `https://www.google.com/maps?q=${lat},${lng}&hl=en&z=16&output=embed`;
}

export function mapLinkUrl(coordinates) {
  const coords = coordinates && coordinates.includes(",") ? coordinates : "23.876895, 90.317569";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`;
}

/** Truncates long text for table cells. */
export function truncate(text = "", length = 90) {
  if (text.length <= length) return text;
  return `${text.slice(0, length).trimEnd()}…`;
}

export const cx = (...classes) => classes.filter(Boolean).join(" ");