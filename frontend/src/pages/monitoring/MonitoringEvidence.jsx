import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  ImageOff,
  RefreshCw,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import { evidenceApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { ROLE_LABELS } from "../../utils/constants";
import { formatDateTime } from "../../utils/format";

const EVIDENCE_STATUSES = ["Submitted", "Verified", "Rejected"];

const STATUS_STYLES = {
  Submitted: "badge-warn",
  Verified: "badge-safe",
  Rejected: "badge-danger",
};

export default function MonitoringEvidence() {
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(() => searchParams.get("status") || "");

  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({ status: "Verified", verification_note: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await evidenceApi.list(status ? { status } : undefined);
      setItems(rows || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const byStatus = { Submitted: 0, Verified: 0, Rejected: 0 };
    items.forEach((item) => {
      if (byStatus[item.status] !== undefined) byStatus[item.status] += 1;
    });
    return byStatus;
  }, [items]);

  const openVerify = (item) => {
    setDetail(item);
    setForm({ status: item.status === "Rejected" ? "Rejected" : "Verified", verification_note: "" });
    setFormError("");
  };

  const submitVerification = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await evidenceApi.verify(detail._id, {
        status: form.status,
        verification_note: form.verification_note.trim() || undefined,
      });
      toast.success(`Evidence marked as "${form.status}".`);
      setDetail(null);
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    const ok = await confirm({
      title: "Delete this evidence?",
      message: "The uploaded file is removed from disk and disappears from the ticket timeline.",
      confirmLabel: "Delete evidence",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await evidenceApi.remove(item._id);
      toast.success("Evidence deleted.");
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // The server only lets the uploader or an administrator delete a file.
  const canDelete = (item) =>
    user?.role === "admin" || String(item.submitted_by?._id) === String(user?._id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence verification"
        subtitle="Photos students attach to a grievance. Verify what supports the claim, reject what does not."
        icon={<BadgeCheck className="h-5 w-5" />}
        actions={
          <button type="button" className="btn-outline" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          label="Submitted"
          value={counts.Submitted}
          hint={counts.Submitted === 0 ? "Nothing waiting" : "Awaiting your decision"}
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
          onClick={() => setStatus((current) => (current === "Submitted" ? "" : "Submitted"))}
          active={status === "Submitted"}
        />
        <StatCard
          label="Verified"
          value={counts.Verified}
          hint="Accepted as valid evidence"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="emerald"
          onClick={() => setStatus((current) => (current === "Verified" ? "" : "Verified"))}
          active={status === "Verified"}
        />
        <StatCard
          label="Rejected"
          value={counts.Rejected}
          hint="Did not support the claim"
          icon={<XCircle className="h-5 w-5" />}
          tone="rose"
          onClick={() => setStatus((current) => (current === "Rejected" ? "" : "Rejected"))}
          active={status === "Rejected"}
        />
      </div>

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <select
          className="input w-auto min-w-[12rem]"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All evidence</option>
          {EVIDENCE_STATUSES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        {status && (
          <button type="button" className="btn-ghost" onClick={() => setStatus("")}>
            <X className="h-4 w-4" /> Clear filter
          </button>
        )}
        <p className="text-xs text-slate-500 sm:ml-auto">
          {items.length} record{items.length === 1 ? "" : "s"} shown
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading the evidence queue…" rows={4} />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={status ? `No ${status.toLowerCase()} evidence` : "No evidence uploaded yet"}
          description={
            status
              ? "Clear the filter to see the rest of the queue."
              : "When a student attaches a photo to a grievance it lands here for verification."
          }
          icon={<ImageOff className="h-6 w-6" />}
          action={
            status ? (
              <button type="button" className="btn-outline" onClick={() => setStatus("")}>
                Clear filter
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article key={item._id} className="card overflow-hidden">
              <a
                href={assetUrl(item.file_url)}
                target="_blank"
                rel="noreferrer"
                className="block h-44 w-full bg-slate-100"
              >
                {item.file_type === "image" ? (
                  <img
                    src={assetUrl(item.file_url)}
                    alt={item.caption || "Evidence"}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center text-slate-400">
                    <ImageOff className="h-10 w-10" />
                  </span>
                )}
              </a>

              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-sm font-semibold text-slate-800">
                    {item.caption || "Untitled evidence"}
                  </p>
                  <span className={`${STATUS_STYLES[item.status] || "badge-neutral"} shrink-0`}>
                    {item.status}
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  {item.submitted_by?.full_name || "Unknown"} •{" "}
                  {ROLE_LABELS[item.submitted_by?.role] || "User"}
                </p>

                {item.complaint_id?.ticket_code && (
                  <p className="text-xs text-slate-500">
                    Ticket{" "}
                    <Link
                      to="/monitoring/grievances"
                      className="font-mono font-semibold text-emerald-700 hover:underline"
                    >
                      {item.complaint_id.ticket_code}
                    </Link>
                    {item.complaint_id.restaurant_id?.restaurant_name
                      ? ` • ${item.complaint_id.restaurant_id.restaurant_name}`
                      : ""}
                  </p>
                )}

                <p className="text-xs text-slate-400">{formatDateTime(item.createdAt)}</p>

                {(item.verification_note || item.verified_by?.full_name) && (
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Decision
                    </p>
                    {item.verified_by?.full_name && (
                      <p className="text-xs text-slate-600">By {item.verified_by.full_name}</p>
                    )}
                    {item.verification_note && (
                      <p className="mt-0.5 text-xs text-slate-600">{item.verification_note}</p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    className="btn-primary flex-1 py-2 text-xs"
                    onClick={() => openVerify(item)}
                  >
                    {item.status === "Submitted" ? "Verify" : "Re-review"}
                  </button>
                  {canDelete(item) && (
                    <button
                      type="button"
                      className="btn-ghost px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
                      onClick={() => remove(item)}
                      aria-label="Delete evidence"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Verify evidence"
        subtitle={detail?.complaint_id?.ticket_code || detail?.caption}
        icon={<BadgeCheck className="h-4 w-4" />}
      >
        <form onSubmit={submitVerification} className="space-y-4">
          <FormError message={formError} />

          {detail && (
            <a
              href={assetUrl(detail.file_url)}
              target="_blank"
              rel="noreferrer"
              className="block h-44 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
            >
              {detail.file_type === "image" ? (
                <img
                  src={assetUrl(detail.file_url)}
                  alt={detail.caption || "Evidence"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="grid h-full w-full place-items-center text-slate-400">
                  <ImageOff className="h-10 w-10" />
                </span>
              )}
            </a>
          )}

          <Field label="Decision" htmlFor="evidence-status" required>
            <Input
              as="select"
              id="evidence-status"
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="Verified">Verified</option>
              <option value="Rejected">Rejected</option>
            </Input>
          </Field>

          <Field
            label="Verification note"
            htmlFor="evidence-note"
            hint="Optional, up to 500 characters. Shown to the student and the outlet."
          >
            <Input
              as="textarea"
              id="evidence-note"
              rows={3}
              maxLength={500}
              placeholder="Why was this accepted or rejected?"
              value={form.verification_note}
              onChange={(event) =>
                setForm((current) => ({ ...current, verification_note: event.target.value }))
              }
            />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setDetail(null)}>
              Cancel
            </button>
            <button
              type="submit"
              className={form.status === "Rejected" ? "btn-danger" : "btn-primary"}
              disabled={saving}
            >
              {saving ? "Saving…" : `Mark ${form.status.toLowerCase()}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}