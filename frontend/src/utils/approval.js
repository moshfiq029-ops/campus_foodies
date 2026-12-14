/**
 * Outlet fields an admin verifies at approval time. The API sends an approved
 * outlet back to "pending" when an owner changes any of them, so the UI warns
 * before saving. Keep in sync with IDENTITY_FIELDS in restaurantController.js.
 */
export const IDENTITY_FIELDS = {
  restaurant_name: "outlet name",
  trade_license: "trade licence",
  location_gate: "location gate",
};

/** Labels of the identity fields `next` would change on `outlet`. */
export function identityChanges(outlet, next) {
  return Object.entries(IDENTITY_FIELDS)
    .filter(
      ([field]) =>
        next[field] !== undefined &&
        String(next[field]).trim() !== String(outlet?.[field] ?? "").trim(),
    )
    .map(([, label]) => label);
}

/** Confirmation copy for an edit that will send an approved outlet back for review. */
export function reReviewPrompt(changes) {
  return {
    title: "Send this outlet back for admin review?",
    message: `Changing the ${changes.join(", ")} needs a fresh admin check. Until it is re-approved, the outlet is hidden from students.`,
    confirmLabel: "Save and resubmit",
    tone: "danger",
  };
}

/** Toast text that reflects what the save actually did to the approval status. */
export function approvalOutcomeMessage(beforeStatus, afterStatus, fallback) {
  if (beforeStatus !== "pending" && afterStatus === "pending") {
    return "Saved and sent to the admin approval queue. The outlet is hidden from students until it is re-approved.";
  }
  if (beforeStatus === "rejected" && afterStatus === "approved") {
    return "Saved and approved automatically.";
  }
  return fallback;
}
