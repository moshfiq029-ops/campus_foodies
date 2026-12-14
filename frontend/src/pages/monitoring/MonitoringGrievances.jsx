import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Eye,
  FileWarning,
  MessageSquareWarning,
  Search,
  X,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge from "../../components/SafetyBadge";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, Input } from "../../components/ui/Form";
import { complaintApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import {
  COMPLAINT_STATUSES,
  complaintStatusStyle,
} from "../../utils/constants";
import { formatDate, formatDateTime } from "../../utils/format";

const TRANSITIONS = {
  "Pending Verification": ["Under Inspection", "Dismissed"],
  "Under Inspection": ["Resolved", "Dismissed", "Pending Verification"],
  Resolved: ["Under Inspection"],
  Dismissed: ["Pending Verification"],
};

const STATUS_TONES = {
  "Pending Verification": "amber",
  "Under Inspection": "sky",
  Resolved: "emerald",
  Dismissed: "slate",
};

function InfoCell({ label, children }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-1 text-sm text-slate-800">{children || "—"}</div>
    </div>
  );
}

export default function MonitoringGrievances() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(() => searchParams.get("status") || "");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState(null);
  const [nextStatus, setNextStatus] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, counters] = await Promise.all([
        complaintApi.list(status ? { status } : undefined),
        complaintApi.stats().catch(() => null),
      ]);
      setComplaints(rows || []);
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

  const openDetail = useCallback(async (complaint) => {
    setDetail({ loading: true, complaint });
    setNextStatus("");
    setNote("");
    setFormError("");
    try {
      const full = await complaintApi.get(complaint._id);
      setDetail({ complaint: full.complaint, evidence: full.evidence || [] });
    } catch (err) {
      toast.error(err.message);
      setDetail({ complaint, evidence: [] });
    }
  }, [toast]);

  // Deep link: ?new=1 opens the newest pending ticket once per visit.
  const autoOpened = useRef(false);
  useEffect(() => {
    if (autoOpened.current || loading) return;
    if (searchParams.get("new") !== "1") return;
    const firstPending = complaints.find((item) => item.status === "Pending Verification");
    autoOpened.current = true;
    if (firstPending) openDetail(firstPending);
  }, [searchParams, complaints, loading, openDetail]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return complaints;
    return complaints.filter(
      (item) =>
        item.ticket_code?.toLowerCase().includes(term) ||
        item.issue_category?.toLowerCase().includes(term) ||
        item.details?.toLowerCase().includes(term) ||
        item.restaurant_id?.restaurant_name?.toLowerCase().includes(term) ||
        item.student_id?.full_name?.toLowerCase().includes(term),
    );
  }, [complaints, search]);

  const counters = stats?.by_status || {};
  const allowed = TRANSITIONS[detail?.complaint?.status] || [];

  const submitStatus = async (event) => {
    event.preventDefault();
    const target = nextStatus || allowed[0];
    if (!target || note.trim().length < 5) return;
    setSaving(true);
    setFormError("");
    try {
      await complaintApi.updateStatus(detail.complaint._id, {
        status: target,
        authority_note: note.trim(),
      });
      toast.success(`Ticket ${detail.complaint.ticket_code} moved to "${target}".`);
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
        title="Grievance queue"
        subtitle="Every student report in one queue. Verify the story, inspect the outlet, close the ticket with a written authority note."
        icon={<FileWarning className="h-5 w-5" />}
        actions={
          <Link to="/monitoring/inspections?new=1" className="btn-primary">
            <ClipboardCheck className="h-4 w-4" /> New inspection
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {COMPLAINT_STATUSES.map((item) => (
          <StatCard
            key={item}
            label={item}
            value={counters[item] ?? 0}
            hint={counters[item] ? "Click to filter" : "Nothing here"}
            icon={<CalendarDays className="h-5 w-5" />}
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
            placeholder="Search ticket code, outlet, student or category…"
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
          <LoadingState label="Loading the grievance queue…" rows={5} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={complaints.length === 0 ? "No tickets in this queue" : "No matches"}
          description={
            complaints.length === 0
              ? "Nothing is waiting on the monitoring team right now. New student reports appear here immediately."
              : "Try a different status filter or search term."
          }
          icon={<MessageSquareWarning className="h-6 w-6" />}
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Outlet</th>
                <th>Complainant</th>
                <th>Category</th>
                <th>Filed</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((complaint) => (
                <tr key={complaint._id}>
                  <td className="font-mono text-xs font-semibold text-slate-700">
                    {complaint.ticket_code}
                  </td>
                  <td>
                    <p className="font-medium text-slate-800">
                      {complaint.restaurant_id?.restaurant_name || "Outlet removed"}
                    </p>
                    <p className="text-xs text-slate-500">{complaint.restaurant_id?.location_gate}</p>
                  </td>
                  <td>
                    <p className="text-sm text-slate-800">
                      {complaint.student_id?.full_name || "—"}
                    </p>
                    <p className="text-xs text-slate-500">{complaint.student_id?.student_id}</p>
                  </td>
                  <td className="text-slate-600">{complaint.issue_category}</td>
                  <td className="text-slate-600">{formatDate(complaint.createdAt)}</td>
                  <td>
                    <span className={complaintStatusStyle(complaint.status)}>{complaint.status}</span>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-outline px-3 py-1.5 text-xs"
                      onClick={() => openDetail(complaint)}
                    >
                      <Eye className="h-3.5 w-3.5" /> Open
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
        title={detail?.complaint?.ticket_code || "Grievance"}
        subtitle={detail?.complaint?.restaurant_id?.restaurant_name}
        icon={<MessageSquareWarning className="h-4 w-4" />}
        size="lg"
        footer={
          detail?.complaint && !detail.loading ? (
            <div className="flex w-full flex-wrap items-center justify-end gap-2">
              {detail.complaint.restaurant_id?._id && detail.complaint.status !== "Resolved" && (
                <Link
                  to={`/monitoring/inspections?new=1&restaurant_id=${detail.complaint.restaurant_id._id}`}
                  className="btn-outline"
                >
                  Record inspection <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <button type="button" className="btn-secondary" onClick={() => setDetail(null)}>
                Close
              </button>
            </div>
          ) : null
        }
      >
        {detail?.loading ? (
          <LoadingState label="Loading ticket…" rows={3} />
        ) : (
          detail?.complaint && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <InfoCell label="Status">
                  <span className={complaintStatusStyle(detail.complaint.status)}>
                    {detail.complaint.status}
                  </span>
                </InfoCell>
                <InfoCell label="Category">{detail.complaint.issue_category}</InfoCell>
                <InfoCell label="Filed">{formatDateTime(detail.complaint.createdAt)}</InfoCell>
                <InfoCell label="Verified by">
                  {detail.complaint.verified_by?.full_name || "Not yet processed"}
                </InfoCell>
              </div>

              <div>
                <p className="label">Full details</p>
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Outlet
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {detail.complaint.restaurant_id?.restaurant_name || "—"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {detail.complaint.restaurant_id?.location_gate || "Gate unknown"}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <SafetyBadge grade={detail.complaint.restaurant_id?.safety_status} />
                    <span className="badge-neutral">
                      Hygiene {detail.complaint.restaurant_id?.hygiene_score ?? "—"}/100
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Complainant
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {detail.complaint.student_id?.full_name || "—"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {detail.complaint.student_id?.student_id || "—"} •{" "}
                    {detail.complaint.student_id?.department || "Department unknown"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{detail.complaint.student_id?.email}</p>
                  <p className="text-xs text-slate-500">{detail.complaint.student_id?.phone}</p>
                </div>
              </div>

              {(detail.complaint.evidence_photo || detail.evidence?.length > 0) && (
                <div>
                  <p className="label">Photo evidence</p>
                  <div className="flex flex-wrap gap-2">
                    {detail.complaint.evidence_photo && (
                      <a
                        href={assetUrl(detail.complaint.evidence_photo)}
                        target="_blank"
                        rel="noreferrer"
                        className="h-24 w-24 overflow-hidden rounded-xl border border-slate-200"
                      >
                        <img
                          src={assetUrl(detail.complaint.evidence_photo)}
                          alt="Complaint evidence"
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
                        className="h-24 w-24 overflow-hidden rounded-xl border border-slate-200"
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

              {allowed.length > 0 && (
                <form onSubmit={submitStatus} className="space-y-3 border-t border-slate-100 pt-4">
                  <Field label="Move this ticket" htmlFor="grievance-status" required>
                    <Input
                      as="select"
                      id="grievance-status"
                      value={nextStatus || allowed[0]}
                      onChange={(event) => setNextStatus(event.target.value)}
                    >
                      {allowed.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </Input>
                  </Field>

                  <Field
                    label="Authority note"
                    htmlFor="grievance-note"
                    required
                    hint="Recorded on the ticket and visible to the student. Minimum 5 characters."
                    error={formError}
                  >
                    <Input
                      as="textarea"
                      id="grievance-note"
                      rows={3}
                      maxLength={800}
                      placeholder="What did you verify and what happens next?"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </Field>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={saving || note.trim().length < 5}
                    >
                      {saving ? "Updating…" : "Apply status change"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}