import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ExternalLink,
  Filter,
  MapPin,
  Search,
  ShieldAlert,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import SafetyBadge, { HygieneMeter } from "../../components/SafetyBadge";
import RatingStars from "../../components/RatingStars";
import Pagination from "../../components/ui/Pagination";
import { Field } from "../../components/ui/Form";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { adminApi, restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import {
  SAFETY_GRADES,
  approvalStatusStyle,
  gradeStyle,
} from "../../utils/constants";
import { formatDate, formatDateTime } from "../../utils/format";

const APPROVAL_OPTIONS = ["pending", "approved", "rejected"];
const SORT_OPTIONS = [
  { value: "rating", label: "Highest rated" },
  { value: "hygiene", label: "Best hygiene score" },
  { value: "newest", label: "Newest first" },
  { value: "name", label: "Name A–Z" },
];

const PAGE_SIZE = 20;

export default function AdminOutlets() {
  const toast = useToast();

  const [filters, setFilters] = useState({
    search: "",
    gate: "",
    approval_status: "",
    safety_status: "",
    sort: "rating",
  });
  const [searchDraft, setSearchDraft] = useState("");
  const [page, setPage] = useState(1);

  const [gates, setGates] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState(null);
  const [safetyPayload, setSafetyPayload] = useState(null);
  const [safetyLoading, setSafetyLoading] = useState(false);
  const [safetyError, setSafetyError] = useState("");

  const [overrideForm, setOverrideForm] = useState({ safety_status: "", hygiene_score: 70, reason: "" });
  const [overrideError, setOverrideError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await restaurantApi.list({
        search: filters.search || undefined,
        gate: filters.gate || undefined,
        approval_status: filters.approval_status || undefined,
        safety_status: filters.safety_status || undefined,
        sort: filters.sort,
        page,
        limit: PAGE_SIZE,
      });
      setRestaurants(data?.restaurants || []);
      setPagination(data?.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    restaurantApi
      .gates()
      .then((list) => setGates(list || []))
      .catch(() => setGates([]));
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setFilters((current) => ({ ...current, search: searchDraft.trim() }));
      setPage(1);
    }, 220);
    return () => window.clearTimeout(handle);
  }, [searchDraft]);

  const openDetail = useCallback(async (restaurant) => {
    setDetail(restaurant);
    setOverrideForm({
      safety_status: restaurant.safety_status || SAFETY_GRADES[1],
      hygiene_score: restaurant.hygiene_score ?? 70,
      reason: "",
    });
    setOverrideError("");
    setSafetyPayload(null);
    setSafetyError("");
    setSafetyLoading(true);
    try {
      setSafetyPayload(await restaurantApi.safety(restaurant._id));
    } catch (err) {
      setSafetyError(err.message);
    } finally {
      setSafetyLoading(false);
    }
  }, []);

  const closeDetail = () => {
    setDetail(null);
    setSafetyPayload(null);
    setSafetyError("");
    setOverrideError("");
  };

  const submitOverride = async (event) => {
    event.preventDefault();
    if (!detail) return;

    const score = Number(overrideForm.hygiene_score);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      setOverrideError("Hygiene score must be a number between 0 and 100.");
      return;
    }
    if (!overrideForm.safety_status) {
      setOverrideError("Choose a safety grade.");
      return;
    }

    setBusy(true);
    setOverrideError("");
    try {
      await adminApi.overrideSafety(detail._id, {
        safety_status: overrideForm.safety_status,
        hygiene_score: score,
        reason: overrideForm.reason.trim(),
      });
      toast.success(
        `${detail.restaurant_name} is now "${overrideForm.safety_status}" with a hygiene score of ${score}.`,
      );
      closeDetail();
      await load();
    } catch (err) {
      setOverrideError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const summary = useMemo(() => {
    const rows = restaurants || [];
    const count = (grade) => rows.filter((row) => row.safety_status === grade).length;
    return {
      loaded: rows.length,
      total: pagination?.total ?? rows.length,
      safe: count(SAFETY_GRADES[0]),
      observing: count(SAFETY_GRADES[1]),
      suspended: count(SAFETY_GRADES[2]),
    };
  }, [restaurants, pagination]);

  const history = safetyPayload?.inspections || [];
  const safetyRecord = safetyPayload?.safety;

  return (
    <div className="space-y-6">
      <PageHeader
        title="All outlets"
        subtitle="Every registered outlet, including unapproved ones. Admin safety overrides change what students see immediately."
        icon={<Store className="h-5 w-5" />}
        breadcrumb="Admin"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Matching outlets"
          value={summary.total}
          hint={`${summary.loaded} shown on this page`}
          icon={<Store className="h-5 w-5" />}
          tone="rose"
        />
        <StatCard
          label="Grade A: Safe"
          value={summary.safe}
          hint="On this page"
          icon={<ShieldAlert className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Under observation"
          value={summary.observing}
          hint="Needs an inspection"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Suspended"
          value={summary.suspended}
          hint="Hidden safety warning"
          icon={<UtensilsCrossed className="h-5 w-5" />}
          tone="slate"
        />
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem] flex-1">
            <label className="label" htmlFor="outlet-search">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="outlet-search"
                className="input pl-9"
                placeholder="Outlet name, gate or address"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="outlet-gate">
              Gate
            </label>
            <select
              id="outlet-gate"
              className="input w-auto min-w-[9rem]"
              value={filters.gate}
              onChange={(event) => {
                setFilters((current) => ({ ...current, gate: event.target.value }));
                setPage(1);
              }}
            >
              <option value="">All gates</option>
              {(gates || []).map((gate) => (
                <option key={gate} value={gate}>
                  {gate}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="outlet-approval">
              Approval
            </label>
            <select
              id="outlet-approval"
              className="input w-auto min-w-[9rem]"
              value={filters.approval_status}
              onChange={(event) => {
                setFilters((current) => ({ ...current, approval_status: event.target.value }));
                setPage(1);
              }}
            >
              <option value="">Any status</option>
              {APPROVAL_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="outlet-safety">
              Safety
            </label>
            <select
              id="outlet-safety"
              className="input w-auto min-w-[10rem]"
              value={filters.safety_status}
              onChange={(event) => {
                setFilters((current) => ({ ...current, safety_status: event.target.value }));
                setPage(1);
              }}
            >
              <option value="">Any grade</option>
              {SAFETY_GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="outlet-sort">
              Sort
            </label>
            <select
              id="outlet-sort"
              className="input w-auto min-w-[10rem]"
              value={filters.sort}
              onChange={(event) => {
                setFilters((current) => ({ ...current, sort: event.target.value }));
                setPage(1);
              }}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setSearchDraft("");
              setFilters({
                search: "",
                gate: "",
                approval_status: "",
                safety_status: "",
                sort: "rating",
              });
              setPage(1);
            }}
          >
            <Filter className="h-4 w-4" /> Clear filters
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading outlets…" rows={5} />
        </div>
      ) : (restaurants || []).length === 0 ? (
        <EmptyState
          title="No outlets match these filters"
          description="Try a broader search, clear the gate and safety filters, or check a different approval status."
          icon={<Store className="h-6 w-6" />}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Outlet</th>
                  <th>Gate</th>
                  <th>Owner</th>
                  <th>Approval</th>
                  <th>Safety</th>
                  <th>Hygiene</th>
                  <th>Rating</th>
                  <th>Complaints</th>
                  <th>Created</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {restaurants.map((restaurant) => (
                  <tr key={restaurant._id}>
                    <td>
                      <div className="flex items-center gap-3">
                        {restaurant.photo_url ? (
                          <img
                            src={assetUrl(restaurant.photo_url)}
                            alt={restaurant.restaurant_name}
                            className="h-10 w-10 shrink-0 rounded-lg object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                            <UtensilsCrossed className="h-4 w-4" />
                          </span>
                        )}
                        <div>
                          <Link
                            to={`/restaurants/${restaurant._id}`}
                            className="font-medium text-slate-800 hover:text-rose-600"
                          >
                            {restaurant.restaurant_name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {restaurant.trade_license || "No licence recorded"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-slate-600">{restaurant.location_gate}</td>
                    <td className="text-slate-600">
                      {restaurant.owner_id?.full_name || "—"}
                      {restaurant.owner_id?.phone && (
                        <span className="block text-xs text-slate-400">
                          {restaurant.owner_id.phone}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={approvalStatusStyle(restaurant.approval_status)}>
                        {restaurant.approval_status}
                      </span>
                    </td>
                    <td>
                      <SafetyBadge grade={restaurant.safety_status} />
                    </td>
                    <td className="w-32">
                      <HygieneMeter score={restaurant.hygiene_score} />
                    </td>
                    <td className="whitespace-nowrap">
                      <RatingStars value={restaurant.rating_average || 0} count={restaurant.rating_count} />
                    </td>
                    <td className="text-slate-600">{restaurant.complaint_count ?? 0}</td>
                    <td className="whitespace-nowrap text-slate-600">
                      {formatDate(restaurant.createdAt)}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-outline px-3 py-1.5 text-xs"
                        onClick={() => openDetail(restaurant)}
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={pagination?.page || 1}
            pages={pagination?.pages || 1}
            total={pagination?.total}
            onChange={setPage}
          />
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={closeDetail}
        title={detail?.restaurant_name}
        subtitle={detail ? `${detail.location_gate} • ${detail.approval_status}` : ""}
        icon={<ShieldAlert className="h-5 w-5" />}
        size="lg"
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Current grade
                </p>
                <div className="mt-1">
                  <SafetyBadge grade={detail.safety_status} size="lg" />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Hygiene score
                </p>
                <div className="mt-2">
                  <HygieneMeter score={detail.hygiene_score} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Last inspected
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {detail.last_inspected ? formatDate(detail.last_inspected) : "Never inspected"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> {detail.address || detail.location_gate}
              </span>
              <Link
                to={`/restaurants/${detail._id}`}
                className="flex items-center gap-1.5 font-medium text-sky-600 hover:text-sky-700"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open public profile
              </Link>
              <Link
                to={`/admin/approvals`}
                className="flex items-center gap-1.5 font-medium text-rose-600 hover:text-rose-700"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Approval decisions
              </Link>
            </div>

            <section className="rounded-2xl border border-slate-200">
              <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <h3 className="text-sm font-semibold text-slate-800">Safety record & inspections</h3>
                {safetyRecord?.safety_status && (
                  <span className={gradeStyle(safetyRecord.safety_status).badge}>
                    {safetyRecord.safety_status}
                  </span>
                )}
              </header>
              <div className="p-5">
                {safetyLoading ? (
                  <LoadingState label="Loading safety history…" rows={2} />
                ) : safetyError ? (
                  <ErrorState message={safetyError} />
                ) : (
                  <>
                    {safetyRecord && (
                      <dl className="mb-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-slate-500">
                            Recorded grade
                          </dt>
                          <dd className="mt-0.5 text-slate-800">{safetyRecord.safety_status || "—"}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-slate-500">
                            Recorded score
                          </dt>
                          <dd className="mt-0.5 text-slate-800">{safetyRecord.hygiene_score ?? "—"}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-slate-500">
                            Open complaints
                          </dt>
                          <dd className="mt-0.5 text-slate-800">{safetyPayload?.open_complaints ?? 0}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-slate-500">
                            Inspection logs
                          </dt>
                          <dd className="mt-0.5 text-slate-800">{history.length}</dd>
                        </div>
                      </dl>
                    )}

                    {history.length === 0 ? (
                      <EmptyState
                        compact
                        title="No inspections logged"
                        description="Monitoring officers have not filed an inspection for this outlet yet."
                        icon={<ShieldAlert className="h-6 w-6" />}
                      />
                    ) : (
                      <div className="table-wrap">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Officer</th>
                              <th>Score</th>
                              <th>Decision</th>
                              <th>Inspected</th>
                              <th>Remarks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {history.map((inspection) => (
                              <tr key={inspection._id}>
                                <td className="text-slate-700">
                                  {inspection.officer_id?.full_name || "—"}
                                </td>
                                <td className="text-slate-700">{inspection.total_score ?? "—"}</td>
                                <td>
                                  <SafetyBadge grade={inspection.decision_status} />
                                </td>
                                <td className="whitespace-nowrap text-slate-600">
                                  {formatDateTime(inspection.inspected_at)}
                                </td>
                                <td className="text-slate-600">{inspection.remarks || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>

            <form onSubmit={submitOverride} className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <h3 className="text-sm font-semibold text-rose-900">Manual safety override</h3>
                  <p className="mt-1 text-xs leading-relaxed text-rose-800">
                    This instantly changes what students see across discover, search and the outlet
                    profile. Suspending an outlet shows a prominent warning instead of hiding it, so
                    use it only when the food risk is confirmed.
                  </p>
                </div>
              </div>

              {detail.safety_override?.overridden_at && (
                <p className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs text-rose-900">
                  <span className="font-semibold">Last override</span>{" "}
                  {formatDateTime(detail.safety_override.overridden_at)}
                  {detail.safety_override.previous_status
                    ? ` (was "${detail.safety_override.previous_status}")`
                    : ""}
                  {detail.safety_override.reason ? `: ${detail.safety_override.reason}` : ""}
                </p>
              )}

              {overrideError && (
                <div className="rounded-xl border border-rose-300 bg-white px-4 py-3 text-sm font-medium text-rose-700">
                  {overrideError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Safety grade" htmlFor="override-grade" required>
                  <select
                    id="override-grade"
                    className="input"
                    value={overrideForm.safety_status}
                    onChange={(event) =>
                      setOverrideForm((current) => ({ ...current, safety_status: event.target.value }))
                    }
                  >
                    {SAFETY_GRADES.map((grade) => (
                      <option key={grade} value={grade}>
                        {grade}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label="Hygiene score"
                  htmlFor="override-score"
                  required
                  hint="0–100, stored on the outlet and its food-safety record."
                >
                  <input
                    id="override-score"
                    type="number"
                    min={0}
                    max={100}
                    className="input"
                    value={overrideForm.hygiene_score}
                    onChange={(event) =>
                      setOverrideForm((current) => ({
                        ...current,
                        hygiene_score: event.target.value,
                      }))
                    }
                  />
                </Field>
              </div>

              <Field
                label="Reason"
                htmlFor="override-reason"
                hint="Saved with the override (who and when) and shown to the owner. Up to 500 characters. The outlet's approval note is not changed."
              >
                <textarea
                  id="override-reason"
                  className="input min-h-[5rem] resize-y"
                  rows={3}
                  maxLength={500}
                  placeholder="e.g. Two confirmed foreign-object complaints this week; pending re-inspection."
                  value={overrideForm.reason}
                  onChange={(event) =>
                    setOverrideForm((current) => ({ ...current, reason: event.target.value }))
                  }
                />
              </Field>

              <div className="flex justify-end gap-2">
                <button type="button" className="btn-outline" onClick={closeDetail}>
                  Cancel
                </button>
                <button type="submit" className="btn-danger" disabled={busy}>
                  {busy ? "Applying…" : "Apply safety override"}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
