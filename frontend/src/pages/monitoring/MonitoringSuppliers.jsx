import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Flag,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import { supplierApi } from "../../services/endpoints";
import { useToast } from "../../context/ToastContext";
import { AUDIT_STATUSES, auditStatusStyle } from "../../utils/constants";

const STATUS_ICONS = {
  "Pending Check": ClipboardList,
  Verified: CheckCircle2,
  Flagged: Flag,
};

const STATUS_TONES = {
  "Pending Check": "amber",
  Verified: "emerald",
  Flagged: "rose",
};

export default function MonitoringSuppliers() {
  const toast = useToast();

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [auditStatus, setAuditStatus] = useState("");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({ audit_status: "Verified", audit_note: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await supplierApi.listAll(auditStatus ? { audit_status: auditStatus } : undefined);
      setSuppliers(rows || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [auditStatus]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const byStatus = { "Pending Check": 0, Verified: 0, Flagged: 0 };
    suppliers.forEach((item) => {
      if (byStatus[item.audit_status] !== undefined) byStatus[item.audit_status] += 1;
    });
    return byStatus;
  }, [suppliers]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return suppliers;
    return suppliers.filter(
      (item) =>
        item.supplier_name?.toLowerCase().includes(term) ||
        item.category?.toLowerCase().includes(term) ||
        item.contact_license?.toLowerCase().includes(term) ||
        item.restaurant_id?.restaurant_name?.toLowerCase().includes(term),
    );
  }, [suppliers, search]);

  const openAudit = (supplier) => {
    setDetail(supplier);
    setForm({
      audit_status: supplier.audit_status === "Flagged" ? "Flagged" : "Verified",
      audit_note: supplier.audit_note || "",
    });
    setFormError("");
  };

  const submitAudit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await supplierApi.audit(detail._id, {
        audit_status: form.audit_status,
        audit_note: form.audit_note.trim() || undefined,
      });
      toast.success(`${detail.supplier_name} marked as "${form.audit_status}".`);
      setDetail(null);
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier audits"
        subtitle="Vendors declared by outlet owners. Verify the licence, flag the risk and keep the supply chain honest."
        icon={<Truck className="h-5 w-5" />}
        actions={
          <button type="button" className="btn-outline" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {AUDIT_STATUSES.map((status) => {
          const Icon = STATUS_ICONS[status];
          return (
            <StatCard
              key={status}
              label={status}
              value={counts[status] ?? 0}
              hint={counts[status] === 0 ? "No suppliers here" : "Click to filter"}
              icon={<Icon className="h-5 w-5" />}
              tone={STATUS_TONES[status]}
              onClick={() => setAuditStatus((current) => (current === status ? "" : status))}
              active={auditStatus === status}
            />
          );
        })}
      </div>

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search supplier, category, licence or outlet…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select
          className="input w-auto min-w-[12rem]"
          value={auditStatus}
          onChange={(event) => setAuditStatus(event.target.value)}
        >
          <option value="">All audit statuses</option>
          {AUDIT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        {(auditStatus || search) && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setAuditStatus("");
              setSearch("");
            }}
          >
            <X className="h-4 w-4" /> Clear
          </button>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading the supplier register…" rows={5} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={suppliers.length === 0 ? "No suppliers registered" : "No suppliers match"}
          description={
            suppliers.length === 0
              ? "Outlet owners declare their vendors here. Nothing has been submitted yet."
              : "Try a different audit status or search term."
          }
          icon={<Truck className="h-6 w-6" />}
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Category</th>
                <th>Outlet</th>
                <th>Licence</th>
                <th>Audit status</th>
                <th>Audited by</th>
                <th>Note</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((supplier) => (
                <tr key={supplier._id}>
                  <td className="font-medium text-slate-800">{supplier.supplier_name}</td>
                  <td className="text-slate-600">{supplier.category}</td>
                  <td>
                    <p className="text-slate-700">
                      {supplier.restaurant_id?.restaurant_name || "Outlet removed"}
                    </p>
                    <p className="text-xs text-slate-500">{supplier.restaurant_id?.location_gate}</p>
                  </td>
                  <td className="font-mono text-xs text-slate-600">
                    {supplier.contact_license || "—"}
                  </td>
                  <td>
                    <span className={auditStatusStyle(supplier.audit_status)}>
                      {supplier.audit_status}
                    </span>
                  </td>
                  <td className="text-slate-600">{supplier.audited_by?.full_name || "Not audited"}</td>
                  <td className="max-w-[16rem] text-xs text-slate-500">
                    {supplier.audit_note || "—"}
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-outline px-3 py-1.5 text-xs"
                      onClick={() => openAudit(supplier)}
                    >
                      <BadgeCheck className="h-3.5 w-3.5" /> Audit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Supplier audit"
        subtitle={detail?.supplier_name}
        icon={<BadgeCheck className="h-4 w-4" />}
      >
        <form onSubmit={submitAudit} className="space-y-4">
          <FormError message={formError} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Category
              </p>
              <p className="mt-1 text-sm text-slate-800">{detail?.category || "—"}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Licence
              </p>
              <p className="mt-1 font-mono text-sm text-slate-800">
                {detail?.contact_license || "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Outlet
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-800">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {detail?.restaurant_id?.restaurant_name || "—"}
                {detail?.restaurant_id?.location_gate
                  ? ` • ${detail.restaurant_id.location_gate}`
                  : ""}
              </p>
              {detail?.restaurant_id?.safety_status && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5" /> Outlet grade:{" "}
                  {detail.restaurant_id.safety_status}
                </p>
              )}
            </div>
          </div>

          <Field label="Audit status" htmlFor="supplier-audit-status" required>
            <Input
              as="select"
              id="supplier-audit-status"
              value={form.audit_status}
              onChange={(event) =>
                setForm((current) => ({ ...current, audit_status: event.target.value }))
              }
            >
              {AUDIT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Input>
          </Field>

          <Field
            label="Audit note"
            htmlFor="supplier-audit-note"
            hint="Optional, up to 500 characters. The outlet owner sees this on their vendor list."
          >
            <Input
              as="textarea"
              id="supplier-audit-note"
              rows={3}
              maxLength={500}
              placeholder="What did you check — licence, cold chain, storage?"
              value={form.audit_note}
              onChange={(event) =>
                setForm((current) => ({ ...current, audit_note: event.target.value }))
              }
            />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setDetail(null)}>
              Cancel
            </button>
            <button
              type="submit"
              className={form.audit_status === "Flagged" ? "btn-danger" : "btn-primary"}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save audit"}
            </button>
          </div>

          <p className="text-center text-xs text-slate-500">
            Need to inspect the outlet instead?{" "}
            {detail?.restaurant_id?._id ? (
              <Link
                to={`/monitoring/inspections?new=1&restaurant_id=${detail.restaurant_id._id}`}
                className="font-semibold text-emerald-600 hover:underline"
                onClick={() => setDetail(null)}
              >
                Record an inspection
              </Link>
            ) : (
              <Link to="/monitoring/inspections?new=1" className="font-semibold text-emerald-600 hover:underline">
                Record an inspection
              </Link>
            )}
          </p>
        </form>
      </Modal>
    </div>
  );
}