import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CalendarClock,
  ClipboardCheck,
  Eye,
  History,
  MapPin,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Star,
  X,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge, { HygieneMeter } from "../../components/SafetyBadge";
import Modal from "../../components/Modal";
import { CardSkeletonGrid, EmptyState, ErrorState } from "../../components/States";
import { restaurantApi } from "../../services/endpoints";
import { SAFETY_GRADES } from "../../utils/constants";
import { formatDate, formatDateTime } from "../../utils/format";

const GRADE_ICONS = {
  [SAFETY_GRADES[0]]: ShieldCheck,
  [SAFETY_GRADES[1]]: ShieldAlert,
  [SAFETY_GRADES[2]]: ShieldX,
};

const GRADE_TONES = ["emerald", "amber", "rose"];

/** `last_officer_id` is stored as a bare ObjectId by the API, so fall back to the officer on the latest inspection. */
function officerName(record, inspections) {
  const direct = record?.last_officer_id;
  if (direct && typeof direct === "object" && direct.full_name) return direct.full_name;
  const latest = (inspections || []).find((item) => item.officer_id?.full_name);
  return latest?.officer_id?.full_name || "—";
}

export default function MonitoringSafety() {
  const [searchParams] = useSearchParams();
  const [outlets, setOutlets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grade, setGrade] = useState(() => searchParams.get("grade") || "");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await restaurantApi.list({
        approval_status: "approved",
        sort: "name",
        limit: 100,
      });
      setOutlets(data?.restaurants || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const byGrade = { [SAFETY_GRADES[0]]: 0, [SAFETY_GRADES[1]]: 0, [SAFETY_GRADES[2]]: 0 };
    outlets.forEach((outlet) => {
      if (byGrade[outlet.safety_status] !== undefined) byGrade[outlet.safety_status] += 1;
    });
    return byGrade;
  }, [outlets]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return outlets.filter((outlet) => {
      if (grade && outlet.safety_status !== grade) return false;
      if (!term) return true;
      return (
        outlet.restaurant_name?.toLowerCase().includes(term) ||
        outlet.location_gate?.toLowerCase().includes(term)
      );
    });
  }, [outlets, grade, search]);

  const openDetail = async (outlet) => {
    setDetail({ outlet, data: null });
    setDetailLoading(true);
    setDetailError("");
    try {
      const [safety, records] = await Promise.all([
        restaurantApi.safety(outlet._id),
        restaurantApi.safetyRecords(outlet._id).catch(() => null),
      ]);
      setDetail({
        outlet: safety?.restaurant || outlet,
        data: {
          safety: safety?.safety || records?.record || null,
          inspections: safety?.inspections || records?.inspections || [],
          openComplaints: safety?.open_complaints ?? records?.record?.open_complaints ?? 0,
        },
      });
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const record = detail?.data?.safety;
  const inspections = detail?.data?.inspections || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outlet safety records"
        subtitle="Hygiene grades for every approved campus outlet, with the complaint load and last inspector remarks behind each score."
        icon={<ShieldCheck className="h-5 w-5" />}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={load}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <Link to="/monitoring/inspections?new=1" className="btn-primary">
              <ClipboardCheck className="h-4 w-4" /> Schedule inspection
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {SAFETY_GRADES.map((item, index) => {
          const Icon = GRADE_ICONS[item];
          return (
            <StatCard
              key={item}
              label={item}
              value={counts[item] ?? 0}
              hint={counts[item] === 0 ? "No outlet in this grade" : "Click to filter the list"}
              icon={<Icon className="h-5 w-5" />}
              tone={GRADE_TONES[index]}
              onClick={() => setGrade((current) => (current === item ? "" : item))}
              active={grade === item}
            />
          );
        })}
      </div>

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search outlet or gate…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select
          className="input w-auto min-w-[12rem]"
          value={grade}
          onChange={(event) => setGrade(event.target.value)}
        >
          <option value="">All grades</option>
          {SAFETY_GRADES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        {(grade || search) && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setGrade("");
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
        <CardSkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={outlets.length === 0 ? "No approved outlets" : "No outlets match"}
          description={
            outlets.length === 0
              ? "Once restaurants are approved by the administrator they appear here with their hygiene grade."
              : "Try a different grade or search term."
          }
          icon={<ShieldAlert className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((outlet) => (
            <article key={outlet._id} className="card flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-slate-900">
                    {outlet.restaurant_name}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {outlet.location_gate || "Gate not recorded"}
                  </p>
                </div>
                <SafetyBadge grade={outlet.safety_status} />
              </div>

              <HygieneMeter score={outlet.hygiene_score} />

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 px-2 py-2">
                  <p className="flex items-center justify-center gap-1 text-sm font-bold text-slate-800">
                    <Star className="h-3.5 w-3.5 text-amber-500" />
                    {Number(outlet.rating_average || 0).toFixed(1)}
                  </p>
                  <p className="text-[11px] text-slate-500">Rating</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-2 py-2">
                  <p className="text-sm font-bold text-slate-800">{outlet.complaint_count ?? 0}</p>
                  <p className="text-[11px] text-slate-500">Complaints</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-2 py-2">
                  <p className="text-sm font-bold text-slate-800">
                    {outlet.last_inspected ? formatDate(outlet.last_inspected) : "—"}
                  </p>
                  <p className="text-[11px] text-slate-500">Last visit</p>
                </div>
              </div>

              {!outlet.last_inspected && (
                <p className="text-xs text-amber-700">This outlet has never been inspected.</p>
              )}

              <div className="mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-outline flex-1 py-2 text-xs"
                  onClick={() => openDetail(outlet)}
                >
                  <Eye className="h-3.5 w-3.5" /> Safety record
                </button>
                <Link
                  to={`/monitoring/inspections?new=1&restaurant_id=${outlet._id}`}
                  className="btn-primary flex-1 py-2 text-xs"
                >
                  <CalendarClock className="h-3.5 w-3.5" /> Inspect
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.outlet?.restaurant_name || "Safety record"}
        subtitle={detail?.outlet?.location_gate}
        icon={<ShieldCheck className="h-4 w-4" />}
        size="lg"
        footer={
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {detail?.outlet?._id && (
              <Link
                to={`/monitoring/inspections?new=1&restaurant_id=${detail.outlet._id}`}
                className="btn-primary"
                onClick={() => setDetail(null)}
              >
                <CalendarClock className="h-4 w-4" /> Schedule inspection
              </Link>
            )}
            <button type="button" className="btn-outline" onClick={() => setDetail(null)}>
              Close
            </button>
          </div>
        }
      >
        {detailLoading ? (
          <div className="space-y-3">
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-16 w-full" />
            <div className="skeleton h-24 w-full" />
          </div>
        ) : detailError ? (
          <ErrorState message={detailError} onRetry={() => detail?.outlet && openDetail(detail.outlet)} />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <SafetyBadge
                grade={record?.safety_status || detail?.outlet?.safety_status}
                size="lg"
                showScore
                score={record?.hygiene_score ?? detail?.outlet?.hygiene_score}
              />
              <span className="badge-info">
                {record?.inspection_count ?? inspections.length} inspection
                {(record?.inspection_count ?? inspections.length) === 1 ? "" : "s"}
              </span>
              {(detail?.data?.openComplaints ?? 0) > 0 ? (
                <span className="badge-danger">
                  <MessageSquareWarning className="h-3.5 w-3.5" /> {detail.data.openComplaints} open
                  complaint{detail.data.openComplaints === 1 ? "" : "s"}
                </span>
              ) : (
                <span className="badge-safe">No open complaints</span>
              )}
            </div>

            <HygieneMeter score={record?.hygiene_score ?? detail?.outlet?.hygiene_score} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Last inspected
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  {record?.last_inspected
                    ? formatDateTime(record.last_inspected)
                    : detail?.outlet?.last_inspected
                      ? formatDateTime(detail.outlet.last_inspected)
                      : "Never"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Last inspector
                </p>
                <p className="mt-1 text-sm text-slate-800">{officerName(record, inspections)}</p>
              </div>
            </div>

            {record?.last_remarks ? (
              <div>
                <p className="label">Last remarks</p>
                <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700">
                  {record.last_remarks}
                </p>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">
                No inspector remarks recorded yet.
              </p>
            )}

            <div>
              <p className="label flex items-center gap-1.5">
                <History className="h-3.5 w-3.5" /> Inspection history
              </p>
              {inspections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">
                  This outlet has not been inspected yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                  {inspections.slice(0, 9).map((item) => (
                    <li key={item._id} className="flex items-start gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          {formatDate(item.inspected_at)} • {item.officer_id?.full_name || "Officer"}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-700">{item.remarks}</p>
                      </div>
                      <SafetyBadge grade={item.decision_status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <Link to="/monitoring/evidence" className="btn-outline py-2 text-xs">
                <Eye className="h-3.5 w-3.5" /> Evidence queue
              </Link>
              <Link to="/monitoring/grievances" className="btn-outline py-2 text-xs">
                <MessageSquareWarning className="h-3.5 w-3.5" /> Grievance queue
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}