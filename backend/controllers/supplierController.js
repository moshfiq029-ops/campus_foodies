const { Supplier, SUPPLY_CATEGORIES, AUDIT_STATUS } = require("../models");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { requireString, optionalString, requireEnum } = require("../utils/validators");
const { findOwnedRestaurant, assertObjectId } = require("./restaurantController");

/** GET /api/restaurants/:restaurantId/suppliers */
const listSuppliers = asyncHandler(async (req, res) => {
  assertObjectId(req.params.restaurantId, "restaurant id");
  // Monitoring/admin audit every vendor; an owner may only list their own.
  if (req.user.role === "owner") await findOwnedRestaurant(req.user, req.params.restaurantId);

  const suppliers = await Supplier.find({ restaurant_id: req.params.restaurantId })
    .populate("audited_by", "full_name staff_id")
    .sort({ category: 1, supplier_name: 1 });

  res.json({ success: true, data: { suppliers } });
});

/** POST /api/restaurants/:restaurantId/suppliers */
const createSupplier = asyncHandler(async (req, res) => {
  const restaurant = await findOwnedRestaurant(req.user, req.params.restaurantId);

  const supplier = await Supplier.create({
    restaurant_id: restaurant._id,
    category: requireEnum(req.body.category, "Supply category", SUPPLY_CATEGORIES),
    supplier_name: requireString(req.body.supplier_name, "Supplier name", { min: 2, max: 100 }),
    contact_license: requireString(req.body.contact_license, "Contact / license", { max: 120 }),
    audit_status: "Pending Check",
  });

  res.status(201).json({ success: true, message: "Supplier added for audit.", data: { supplier } });
});

/**
 * PATCH /api/suppliers/:id - owner edits details.
 * Audit fields belong to the monitoring team: owners cannot set audit_status
 * or audit_note here, and changing a verified vendor's identity (name or
 * licence) voids the verification until an officer audits it again.
 */
const updateSupplier = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "supplier id");
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound("Supplier not found.");
  await findOwnedRestaurant(req.user, supplier.restaurant_id.toString());

  const before = { name: supplier.supplier_name, license: supplier.contact_license };

  if (req.body.category !== undefined)
    supplier.category = requireEnum(req.body.category, "Supply category", SUPPLY_CATEGORIES);
  if (req.body.supplier_name !== undefined)
    supplier.supplier_name = requireString(req.body.supplier_name, "Supplier name", { min: 2, max: 100 });
  if (req.body.contact_license !== undefined)
    supplier.contact_license = requireString(req.body.contact_license, "Contact / license", { max: 120 });

  const identityChanged =
    supplier.supplier_name !== before.name || supplier.contact_license !== before.license;

  let message = "Supplier updated.";
  if (identityChanged && supplier.audit_status === "Verified") {
    supplier.audit_status = "Pending Check";
    supplier.audited_by = undefined;
    message = "Supplier updated. The vendor details changed, so it is back in the monitoring team's audit queue.";
  }

  await supplier.save();
  res.json({ success: true, message, data: { supplier } });
});

/** PATCH /api/suppliers/:id/audit - monitoring team verifies or flags a vendor. */
const auditSupplier = asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, "supplier id");
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound("Supplier not found.");

  supplier.audit_status = requireEnum(req.body.audit_status, "Audit status", AUDIT_STATUS);
  supplier.audit_note = optionalString(req.body.audit_note, "Audit note", { max: 500 });
  supplier.audited_by = req.user._id;

  await supplier.save();
  res.json({
    success: true,
    message: `Supplier marked as "${supplier.audit_status}".`,
    data: { supplier },
  });
});

/** DELETE /api/suppliers/:id */
const deleteSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound("Supplier not found.");
  await findOwnedRestaurant(req.user, supplier.restaurant_id.toString());

  await supplier.deleteOne();
  res.json({ success: true, message: "Supplier removed." });
});

/** GET /api/suppliers - monitoring/admin view of every vendor record. */
const listAllSuppliers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.audit_status) filter.audit_status = req.query.audit_status;

  const suppliers = await Supplier.find(filter)
    .populate("restaurant_id", "restaurant_name location_gate safety_status")
    .populate("audited_by", "full_name staff_id")
    .sort({ audit_status: 1, supplier_name: 1 })
    .limit(300);

  res.json({ success: true, data: { suppliers } });
});

module.exports = {
  listSuppliers,
  createSupplier,
  updateSupplier,
  auditSupplier,
  deleteSupplier,
  listAllSuppliers,
};