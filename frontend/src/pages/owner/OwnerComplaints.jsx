import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, MessageSquareWarning, ShieldAlert, ShieldCheck } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import SafetyBadge from "../../components/SafetyBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { complaintApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { COMPLAINT_STATUSES, complaintStatusStyle } from "../../utils/constants";
import { formatDateTime } from "../../utils/format";

/** Owners read the ticket their outlet received; only the authority can move it. */
export default function OwnerComplaints() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setComplaints(await complaintApi.list(status ? { status } : undefined));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const fromUrl = searchParams.get("status") || "";
    setStatus((current) => (current === fromUrl ? current : fromUrl));
  }, [searchParams]);

  const changeStatus = (next) => {
    setStatus(next);
    const params = new URLSearchParams(searchParams);
    if (next) params.set("status", next);
    else params.delete("status");
    setSearchParams(params, { replace: true });
  };

  const counts = useMemo(() => {
    const map = Object.fromEntries(COMPLAINT_STATUSES.map((item) => [item, 0]));
    complaints.forEach((complaint) => {
      map[complaint.status] = (map[complaint.status] || 0) + 1;
    });
    return map;
  }, [complaints]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return complaints;
    return complaints.filter((complaint) =>
      [
        complaint.ticket_code,
        complaint.issue_category,
        complaint.details,
        complaint.restaurant_id?.restaurant_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [complaints, search]);

  const openDetail = async (complaint) => {
    setDetail({ complaint, evidence: [] });
    setDetailLoading(true);
    setDetailError("");
    try {
      setDetail(await complaintApi.get(complaint._id));
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaints against my outlet"
        subtitle="Read-only view. Status changes and authority notes are made by the university monitoring team."
        icon={<MessageSquareWarning className="h-5 w-5" />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {COMPLAINT_STATUSES.map((item) => (
          <StatCard
            key={item}
            label={item}
            value={counts[item] || 0}
            icon={<ShieldAlert className="h-5 w-5" />}
            tone={
              item === "Resolved"
                ? "emerald"
                : item === "Under Inspection"
                  ? "sky"
                  : item === "Dismissed"
                    ? "slate"
                    : "amber"
            }
            active={status === item}
            onClick={() => changeStatus(status === item ? "" : item)}
          />
        ))}
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input
          className="input flex-1 min-w-[12rem]"
          placeholder="Search by ticket code, outlet or category…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="input w-auto min-w-[13rem]" value={status} onChange={(event) => changeStatus(event.target.value)}>
          <option value="">All statuses</option>
          {COMPLAINT_STATUSES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading complaints…" rows={4} />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title={complaints.length === 0 ? "No complaints received" : "No complaints match your search"}
          description={
            complaints.length === 0
              ? "Students have not reported a food safety issue with your outlet. Keep your hygiene record clean."
              : "Try a different status filter or clear the search box."
          }
          icon={<MessageSquareWarning className="h-6 w-6" />}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Outlet</th>
                  <th>Category</th>
                  <th>Filed</th>
                  <th>Status</th>
                  <th className="text-right">View</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((complaint) => (
                  <tr key={complaint._id}>
                    <td className="font-mono text-xs font-semibold text-slate-700">
                      {complaint.ticket_code}
                    </td>
                    <td className="text-slate-600">{complaint.restaurant_id?.restaurant_name || "—"}</td>
                    <td className="text-slate-600">{complaint.issue_category}</td>
                    <td className="text-slate-600">{formatDateTime(complaint.createdAt)}</td>
                    <td>
                      <span className={complaintStatusStyle(complaint.status)}>{complaint.status}</span>
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          className="btn-ghost p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                          onClick={() => openDetail(complaint)}
                          aria-label={`View ${complaint.ticket_code}`}
                        >
                          <Eye className="h-4 w-4" />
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

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.complaint?.ticket_code || "Complaint"}
        subtitle={detail?.complaint?.issue_category}
        icon={<MessageSquareWarning className="h-4 w-4" />}
        size="lg"
      >
        {detailError && <ErrorState message={detailError} />}
        {detail?.complaint && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={complaintStatusStyle(detail.complaint.status)}>{detail.complaint.status}</span>
              {detail.complaint.restaurant_id?.safety_status && (
                <SafetyBadge grade={detail.complaint.restaurant_id.safety_status} />
              )}
              <span className="text-xs text-slate-500">
                Filed {formatDateTime(detail.complaint.createdAt)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Complainant</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> Identity protected
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Only the monitoring team can see who filed this report. Respond by fixing the issue; the
                  team will follow up with the student.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Outlet</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {detail.complaint.restaurant_id?.restaurant_name || "—"}
                </p>
                <p className="text-xs text-slate-500">{detail.complaint.restaurant_id?.location_gate || ""}</p>
                {detail.complaint.restaurant_id?.hygiene_score !== undefined && (
                  <p className="text-xs text-slate-500">
                    Hygiene score at filing: {detail.complaint.restaurant_id.hygiene_score}/100
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Details</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {detail.complaint.details}
              </p>
            </div>

            {detail.complaint.evidence_photo && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Photo attached by the student
                </p>
                <a href={assetUrl(detail.complaint.evidence_photo)} target="_blank" rel="noreferrer">
                  <img
                    src={assetUrl(detail.complaint.evidence_photo)}
                    alt="Student evidence"
                    className="max-h-72 w-full rounded-xl border border-slate-200 object-cover"
                  />
                </a>
              </div>
            )}

            {detail.evidence?.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Additional evidence ({detail.evidence.length})
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detail.evidence.map((item) => (
                    <a
                      key={item._id}
                      href={assetUrl(item.file_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="overflow-hidden rounded-xl border border-slate-200"
                    >
                      <img
                        src={assetUrl(item.file_url)}
                        alt={item.caption || "Evidence"}
                        className="h-24 w-full object-cover"
                        loading="lazy"
                      />
                      <p className="truncate px-2 py-1 text-[11px] text-slate-500">
                        {item.caption || item.status}
                      </p>
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                University action
              </p>
              {detailLoading ? (
                <p className="mt-1 text-sm text-slate-500">Loading…</p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-slate-600">
                    {detail.complaint.authority_note ||
                      "No authority note recorded yet. The monitoring team records a note whenever the ticket status changes."}
                  </p>
                  {detail.complaint.verified_by?.full_name && (
                    <p className="mt-1 text-xs text-slate-500">
                      Recorded by {detail.complaint.verified_by.full_name}
                      {detail.complaint.verified_by.staff_id
                        ? ` (${detail.complaint.verified_by.staff_id})`
                        : ""}
                    </p>
                  )}
                </>
              )}
            </div>

            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              As the outlet owner you cannot change the status. Respond quickly on the premises — an unresolved
              grievance pushes your outlet towards an inspection. See the{" "}
              <Link to="/owner/outlets" className="font-semibold underline">
                public safety record
              </Link>{" "}
              students see.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}