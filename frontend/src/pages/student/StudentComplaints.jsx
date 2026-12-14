import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Clock,
  Eye,
  FileWarning,
  MessageSquareWarning,
  Search,
  Trash2,
  X,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { complaintApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { COMPLAINT_STATUSES, complaintStatusStyle } from "../../utils/constants";
import { formatDateTime } from "../../utils/format";

const STATUS_TONES = {
  "Pending Verification": "amber",
  "Under Inspection": "sky",
  Resolved: "emerald",
  Dismissed: "slate",
};

export default function StudentComplaints() {
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();

  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, counters] = await Promise.all([
        complaintApi.list(status ? { status } : undefined),
        complaintApi.stats().catch(() => null),
      ]);
      setComplaints(rows);
      setStats(counters);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return complaints;
    return complaints.filter(
      (item) =>
        item.ticket_code?.toLowerCase().includes(term) ||
        item.restaurant_id?.restaurant_name?.toLowerCase().includes(term) ||
        item.issue_category?.toLowerCase().includes(term) ||
        item.details?.toLowerCase().includes(term),
    );
  }, [complaints, search]);

  const openDetail = async (complaint) => {
    setDetail({ loading: true, complaint });
    try {
      const full = await complaintApi.get(complaint._id);
      setDetail({ complaint: full.complaint, evidence: full.evidence });
    } catch (err) {
      toast.error(err.message);
      setDetail({ complaint });
    }
  };

  // Deep link: /student/complaints?new=1 opens the newest ticket in a viewer-friendly way.
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const withdraw = async (complaint) => {
    const ok = await confirm({
      title: "Withdraw this complaint?",
      message: `Ticket ${complaint.ticket_code} will be removed. You can only withdraw while it is still "Pending Verification".`,
      confirmLabel: "Withdraw",
      tone: "danger",
    });
    if (!ok) return;

    try {
      await complaintApi.remove(complaint._id);
      toast.success("Complaint withdrawn.");
      setDetail(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const counters = stats?.by_status || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="My complaints"
        subtitle="Track every grievance you filed, from submission through inspection to resolution."
        icon={<MessageSquareWarning className="h-5 w-5" />}
        actions={
          <Link to="/student" className="btn-primary">
            <FileWarning className="h-4 w-4" /> File a new complaint
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {COMPLAINT_STATUSES.map((item) => (
          <StatCard
            key={item}
            label={item}
            value={counters[item] ?? 0}
            icon={<Clock className="h-5 w-5" />}
            tone={STATUS_TONES[item]}
            onClick={() => setStatus((current) => (current === item ? "" : item))}
            active={status === item}
          />
        ))}
      </div>

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by ticket code, outlet or category…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select
          className="input w-auto min-w-[12rem]"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          {COMPLAINT_STATUSES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        {(status || search) && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setStatus("");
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
          <LoadingState label="Loading your complaints…" rows={4} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={complaints.length === 0 ? "You haven't filed any complaints" : "No matches"}
          description={
            complaints.length === 0
              ? "If you experience a food safety issue, report it with photo evidence — the monitoring team will follow up."
              : "Try a different status filter or search term."
          }
          icon={<MessageSquareWarning className="h-6 w-6" />}
          action={
            complaints.length === 0 ? (
              <Link to="/student" className="btn-primary">
                Browse outlets
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((complaint) => (
            <article key={complaint._id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {complaint.ticket_code}
                    </span>
                    <span className={complaintStatusStyle(complaint.status)}>{complaint.status}</span>
                    <span className="badge-neutral">{complaint.issue_category}</span>
                  </div>
                  <h3 className="mt-2 font-semibold text-slate-900">
                    {complaint.restaurant_id?.restaurant_name || "Outlet removed"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {complaint.restaurant_id?.location_gate} • filed {formatDateTime(complaint.createdAt)}
                  </p>
                  <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-slate-600">
                    {complaint.details}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" className="btn-outline py-2 text-xs" onClick={() => openDetail(complaint)}>
                    <Eye className="h-3.5 w-3.5" /> Details
                  </button>
                  {complaint.status === "Pending Verification" && (
                    <button
                      type="button"
                      className="btn-ghost px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
                      onClick={() => withdraw(complaint)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Withdraw
                    </button>
                  )}
                </div>
              </div>

              {(complaint.evidence_photo || complaint.authority_note) && (
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                  {complaint.evidence_photo && (
                    <a
                      href={assetUrl(complaint.evidence_photo)}
                      target="_blank"
                      rel="noreferrer"
                      className="block h-14 w-14 overflow-hidden rounded-lg border border-slate-200"
                    >
                      <img
                        src={assetUrl(complaint.evidence_photo)}
                        alt="Evidence"
                        className="h-full w-full object-cover"
                      />
                    </a>
                  )}
                  {complaint.authority_note && (
                    <p className="flex-1 text-xs text-slate-500">
                      <span className="font-semibold text-slate-600">Authority note:</span>{" "}
                      {complaint.authority_note}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.complaint?.ticket_code || "Complaint"}
        subtitle={detail?.complaint?.restaurant_id?.restaurant_name}
        icon={<MessageSquareWarning className="h-4 w-4" />}
        size="lg"
      >
        {detail?.loading ? (
          <LoadingState label="Loading ticket…" rows={3} />
        ) : (
          detail?.complaint && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
                  <p className="mt-1">
                    <span className={complaintStatusStyle(detail.complaint.status)}>
                      {detail.complaint.status}
                    </span>
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Category</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {detail.complaint.issue_category}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Filed</p>
                  <p className="mt-1 text-sm text-slate-800">
                    {formatDateTime(detail.complaint.createdAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Verified by
                  </p>
                  <p className="mt-1 text-sm text-slate-800">
                    {detail.complaint.verified_by?.full_name || "Awaiting verification"}
                  </p>
                </div>
              </div>

              <div>
                <p className="label">Details</p>
                <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700">
                  {detail.complaint.details}
                </p>
              </div>

              {detail.complaint.authority_note && (
                <div>
                  <p className="label">Authority note</p>
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    {detail.complaint.authority_note}
                  </p>
                </div>
              )}

              {(detail.evidence?.length > 0 || detail.complaint.evidence_photo) && (
                <div>
                  <p className="label">Evidence</p>
                  <div className="flex flex-wrap gap-2">
                    {detail.complaint.evidence_photo && (
                      <a
                        href={assetUrl(detail.complaint.evidence_photo)}
                        target="_blank"
                        rel="noreferrer"
                        className="h-20 w-20 overflow-hidden rounded-xl border border-slate-200"
                      >
                        <img
                          src={assetUrl(detail.complaint.evidence_photo)}
                          alt="Primary evidence"
                          className="h-full w-full object-cover"
                        />
                      </a>
                    )}
                    {(detail.evidence || []).map((item) => (
                      <a
                        key={item._id}
                        href={assetUrl(item.file_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="h-20 w-20 overflow-hidden rounded-xl border border-slate-200"
                      >
                        <img
                          src={assetUrl(item.file_url)}
                          alt={item.caption || "Evidence"}
                          className="h-full w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                {detail.complaint.status === "Pending Verification" && (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => withdraw(detail.complaint)}
                  >
                    <Trash2 className="h-4 w-4" /> Withdraw complaint
                  </button>
                )}
                <button type="button" className="btn-outline" onClick={() => setDetail(null)}>
                  Close
                </button>
              </div>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}