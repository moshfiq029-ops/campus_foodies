import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Pencil, Plus, Trash2, Truck } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import OutletSelect from "../../components/ui/OutletSelect";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { supplierApi } from "../../services/endpoints";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { AUDIT_STATUSES, SUPPLY_CATEGORIES, auditStatusStyle } from "../../utils/constants";
import { formatDate } from "../../utils/format";

const emptySupplier = { supplier_name: "", category: SUPPLY_CATEGORIES[0], contact_license: "" };

export default function OwnerSuppliers() {
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const { restaurants, selected, selectedId, setSelectedId, loading: outletsLoading, error: outletError, reload } =
    useOwnedOutlets();

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptySupplier);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSuppliers = useCallback(async () => {
    if (!selectedId) {
      setSuppliers([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setSuppliers(await supplierApi.listForRestaurant(selectedId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const openEditor = useCallback((supplier) => {
    setEditing(supplier);
    setForm(
      supplier
        ? {
            supplier_name: supplier.supplier_name,
            category: supplier.category,
            contact_license: supplier.contact_license,
          }
        : emptySupplier,
    );
    setFormError("");
    setEditorOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get("new") === "1" && selectedId) {
      openEditor(null);
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, selectedId, openEditor, setSearchParams]);

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      const payload = {
        supplier_name: form.supplier_name.trim(),
        category: form.category,
        contact_license: form.contact_license.trim(),
      };

      if (editing) {
        const updated = await supplierApi.update(editing._id, payload);
        const reaudit = editing.audit_status === "Verified" && updated.audit_status === "Pending Check";
        toast.success(
          reaudit
            ? "Supplier updated. The vendor details changed, so it needs a new monitoring audit."
            : "Supplier updated.",
        );
      } else {
        await supplierApi.create(selectedId, payload);
        toast.success("Supplier added — awaiting monitoring audit.");
      }
      setEditorOpen(false);
      await loadSuppliers();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (supplier) => {
    const ok = await confirm({
      title: `Remove ${supplier.supplier_name}?`,
      message: "The vendor record and its audit history are deleted.",
      confirmLabel: "Remove supplier",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await supplierApi.remove(supplier._id);
      toast.success("Supplier removed.");
      await loadSuppliers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const counts = useMemo(() => {
    const map = Object.fromEntries(AUDIT_STATUSES.map((status) => [status, 0]));
    suppliers.forEach((supplier) => {
      map[supplier.audit_status] = (map[supplier.audit_status] || 0) + 1;
    });
    return map;
  }, [suppliers]);

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Supplier register" icon={<Truck className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Suppliers are registered against a specific outlet so the monitoring team can audit them."
          icon={<Truck className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier register"
        subtitle="Declare who supplies your raw materials. The monitoring team audits each vendor and can flag unsafe sources."
        icon={<Truck className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> Add supplier
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Registered vendors" value={suppliers.length} icon={<Truck className="h-5 w-5" />} />
        <StatCard
          label="Verified by monitoring"
          value={counts.Verified || 0}
          icon={<Truck className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Flagged vendors"
          value={counts.Flagged || 0}
          hint="Replace these sources"
          icon={<Truck className="h-5 w-5" />}
          tone="rose"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">
        You cannot set the audit status yourself — only the monitoring team or a university admin can verify or
        flag a vendor. New entries start as{" "}
        <span className="badge-warn">Pending Check</span>.
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadSuppliers} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading suppliers…" rows={4} />
        </div>
      ) : suppliers.length === 0 ? (
        <EmptyState
          title="No suppliers declared"
          description="List every vendor that supplies your kitchen. Declaring sources is part of the food-safety compliance record."
          icon={<Truck className="h-6 w-6" />}
          action={
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> Add your first supplier
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Category</th>
                  <th>Contact / licence</th>
                  <th>Audit status</th>
                  <th>Audited by</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier._id}>
                    <td>
                      <p className="font-medium text-slate-800">{supplier.supplier_name}</p>
                      {supplier.audit_note && (
                        <p className="mt-0.5 text-xs text-slate-500">{supplier.audit_note}</p>
                      )}
                    </td>
                    <td className="text-slate-600">{supplier.category}</td>
                    <td className="text-slate-600">{supplier.contact_license}</td>
                    <td>
                      <span className={auditStatusStyle(supplier.audit_status)}>{supplier.audit_status}</span>
                    </td>
                    <td className="text-slate-600">
                      {supplier.audited_by?.full_name || <span className="text-slate-400">Not audited</span>}
                      {supplier.audited_by?.staff_id && (
                        <p className="text-xs text-slate-400">{supplier.audited_by.staff_id}</p>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="btn-ghost p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                          onClick={() => openEditor(supplier)}
                          aria-label={`Edit ${supplier.supplier_name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost p-2 text-rose-600 hover:bg-rose-50"
                          onClick={() => remove(supplier)}
                          aria-label={`Remove ${supplier.supplier_name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500">
        {selected
          ? `Showing vendors declared for ${selected.restaurant_name} (registered ${formatDate(selected.createdAt)}).`
          : "Select an outlet to see its declared vendors."}
      </p>

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit supplier" : "Declare a supplier"}
        subtitle={selected?.restaurant_name}
        icon={<Truck className="h-4 w-4" />}
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <Field label="Supplier / vendor name" htmlFor="supplier-name" required hint="2–100 characters.">
            <Input
              id="supplier-name"
              required
              minLength={2}
              maxLength={100}
              placeholder="Kazi Farms Poultry"
              value={form.supplier_name}
              onChange={(event) =>
                setForm((current) => ({ ...current, supplier_name: event.target.value }))
              }
            />
          </Field>

          <Field label="What do they supply?" htmlFor="supplier-category" required>
            <Input
              as="select"
              id="supplier-category"
              value={form.category}
              onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
            >
              {SUPPLY_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Input>
          </Field>

          <Field
            label="Contact number or trade licence"
            htmlFor="supplier-license"
            required
            hint="Up to 120 characters — this is what the auditor will verify."
          >
            <Input
              id="supplier-license"
              required
              maxLength={120}
              placeholder="01700-000000 or TRAD/2026/0099"
              value={form.contact_license}
              onChange={(event) =>
                setForm((current) => ({ ...current, contact_license: event.target.value }))
              }
            />
          </Field>

          {editing?.audit_note && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <p className="font-semibold text-slate-700">Monitoring team note</p>
              <p className="mt-0.5">{editing.audit_note}</p>
            </div>
          )}
          {editing?.audit_status === "Verified" && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              This vendor is verified. Changing its name or contact/licence sends it back to the monitoring team for
              a new audit.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save changes" : "Add supplier"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}