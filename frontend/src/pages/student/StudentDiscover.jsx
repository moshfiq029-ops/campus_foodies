import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  MapPin,
  Search,
  Tag,
  UtensilsCrossed,
  ShieldCheck,
  ShieldAlert,
  SlidersHorizontal,
  MessageSquareWarning,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge from "../../components/SafetyBadge";
import RatingStars from "../../components/RatingStars";
import { CardSkeletonGrid, EmptyState, ErrorState } from "../../components/States";
import Modal from "../../components/Modal";
import ImageUploader from "../../components/ui/ImageUploader";
import { Field, FormError, Input } from "../../components/ui/Form";
import { complaintApi, dashboardApi, offerApi, restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { COMPLAINT_CATEGORIES, SAFETY_GRADES } from "../../utils/constants";
import { formatDate } from "../../utils/format";

const SORTS = [
  { value: "rating", label: "Top rated" },
  { value: "hygiene", label: "Hygiene score" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A–Z" },
];

const emptyComplaint = { restaurant_id: "", issue_category: COMPLAINT_CATEGORIES[0], details: "", photo: null };

/** Card used on the discovery grid. */
function OutletCard({ restaurant, onReport }) {
  return (
    <div className="card-hover overflow-hidden">
      <Link to={`/restaurants/${restaurant._id}`} className="block">
        <div className="relative h-40 w-full bg-slate-100">
          {restaurant.photo_url ? (
            <img
              src={assetUrl(restaurant.photo_url)}
              alt={restaurant.restaurant_name}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
              <UtensilsCrossed className="h-10 w-10" />
            </div>
          )}
          <span className="absolute left-3 top-3">
            <SafetyBadge grade={restaurant.safety_status} />
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2 py-1 text-[11px] font-bold text-slate-700 shadow-sm">
            {restaurant.hygiene_score}/100
          </span>
        </div>
      </Link>
      <div className="space-y-2 p-5">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/restaurants/${restaurant._id}`}
            className="truncate font-semibold text-slate-900 hover:text-emerald-700"
          >
            {restaurant.restaurant_name}
          </Link>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 shrink-0" /> {restaurant.location_gate}
          {restaurant.opening_hours && <span className="truncate">• {restaurant.opening_hours}</span>}
        </p>
        <RatingStars value={restaurant.rating_average} count={restaurant.rating_count} />
        <div className="flex items-center gap-2 pt-1">
          <Link
            to={`/restaurants/${restaurant._id}`}
            className="btn-outline flex-1 py-2 text-xs"
          >
            View profile <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => onReport(restaurant)}
            className="btn-ghost px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
            title="Report an issue"
          >
            <MessageSquareWarning className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StudentDiscover() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [restaurants, setRestaurants] = useState([]);
  const [gates, setGates] = useState([]);
  const [offers, setOffers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    search: "",
    gate: "",
    safety_status: "",
    sort: "rating",
  });
  const [showFilters, setShowFilters] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState(emptyComplaint);
  const [reportError, setReportError] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params[key] = value;
      });
      const result = await restaurantApi.list(params);
      setRestaurants(result.restaurants);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(loadRestaurants, 220);
    return () => window.clearTimeout(timer);
  }, [loadRestaurants]);

  useEffect(() => {
    let active = true;
    Promise.all([
      restaurantApi.gates().catch(() => []),
      offerApi.live().catch(() => []),
      dashboardApi.student().catch(() => null),
    ]).then(([gateList, offerList, dashboard]) => {
      if (!active) return;
      setGates(gateList);
      setOffers(offerList);
      setSummary(dashboard);
    });
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const byStatus = { safe: 0, observed: 0, suspended: 0 };
    restaurants.forEach((item) => {
      if (item.safety_status === SAFETY_GRADES[0]) byStatus.safe += 1;
      else if (item.safety_status === SAFETY_GRADES[1]) byStatus.observed += 1;
      else if (item.safety_status === SAFETY_GRADES[2]) byStatus.suspended += 1;
    });
    return byStatus;
  }, [restaurants]);

  const openComplaint = useCallback((restaurant) => {
    setReportForm({ ...emptyComplaint, restaurant_id: restaurant._id });
    setReportError("");
    setReportOpen(true);
  }, []);

  // Deep link from the navbar quick action: /student?new=1
  useEffect(() => {
    if (searchParams.get("new") === "1" && restaurants.length > 0) {
      openComplaint(restaurants[0]);
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, restaurants, openComplaint, setSearchParams]);

  const submitComplaint = async (event) => {
    event.preventDefault();
    setReportError("");
    setReportBusy(true);
    try {
      const created = await complaintApi.create(reportForm);
      toast.success(`Complaint filed. Your ticket is ${created.ticket_code}.`);
      setReportOpen(false);
      setReportForm(emptyComplaint);
    } catch (err) {
      setReportError(err.message);
    } finally {
      setReportBusy(false);
    }
  };

  const complaintStatus = summary?.complaint_status || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discover safe food on campus"
        subtitle="Every outlet here has been approved by the university. Grades and hygiene scores come from real field inspections."
        icon={<Search className="h-5 w-5" />}
        actions={
          <button type="button" className="btn-danger" onClick={() => setReportOpen(true)}>
            <MessageSquareWarning className="h-4 w-4" /> Report an issue
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Grade A outlets"
          value={counts.safe}
          hint="Passed latest inspection"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Under observation"
          value={counts.observed}
          hint="Improvement required"
          icon={<ShieldAlert className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Live offers"
          value={offers.length}
          hint="Active discounts today"
          icon={<Tag className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="My open complaints"
          value={(complaintStatus["Pending Verification"] || 0) + (complaintStatus["Under Inspection"] || 0)}
          hint={`${complaintStatus.Resolved || 0} resolved so far`}
          icon={<Sparkles className="h-5 w-5" />}
          tone="rose"
        />
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Search outlets, gates or addresses…"
              value={filters.search}
              onChange={(event) =>
                setFilters((current) => ({ ...current, search: event.target.value }))
              }
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input w-auto min-w-[9rem]"
              value={filters.gate}
              onChange={(event) =>
                setFilters((current) => ({ ...current, gate: event.target.value }))
              }
            >
              <option value="">All gates</option>
              {gates.map((gate) => (
                <option key={gate} value={gate}>
                  {gate}
                </option>
              ))}
            </select>

            <select
              className="input w-auto min-w-[10rem]"
              value={filters.safety_status}
              onChange={(event) =>
                setFilters((current) => ({ ...current, safety_status: event.target.value }))
              }
            >
              <option value="">Any safety grade</option>
              {SAFETY_GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-outline lg:hidden"
              onClick={() => setShowFilters((value) => !value)}
            >
              <SlidersHorizontal className="h-4 w-4" /> Sort
            </button>

            <select
              className={`input w-auto min-w-[9rem] ${showFilters ? "" : "hidden lg:block"}`}
              value={filters.sort}
              onChange={(event) =>
                setFilters((current) => ({ ...current, sort: event.target.value }))
              }
            >
              {SORTS.map((sort) => (
                <option key={sort.value} value={sort.value}>
                  {sort.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {offers.length > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
            <Tag className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="text-xs leading-relaxed text-emerald-800">
              <span className="font-semibold">{offers.length} live offer{offers.length === 1 ? "" : "s"}</span>{" "}
              today — {offers.slice(0, 3).map((offer) => offer.title).join(", ")}
              {offers.length > 3 ? "…" : ""}
            </p>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadRestaurants} />
      ) : loading ? (
        <CardSkeletonGrid count={6} />
      ) : restaurants.length === 0 ? (
        <EmptyState
          title="No outlets match your filters"
          description="Try clearing the gate or safety grade filter, or search for a different name."
          icon={<UtensilsCrossed className="h-6 w-6" />}
          action={
            <button
              type="button"
              className="btn-outline"
              onClick={() => setFilters({ search: "", gate: "", safety_status: "", sort: "rating" })}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {restaurants.map((restaurant) => (
            <OutletCard key={restaurant._id} restaurant={restaurant} onReport={openComplaint} />
          ))}
        </div>
      )}

      {summary?.my_complaints?.length > 0 && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-800">Your recent complaints</h2>
            <Link to="/student/complaints" className="text-xs font-semibold text-emerald-600">
              View all →
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {summary.my_complaints.slice(0, 4).map((complaint) => (
              <li key={complaint._id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {complaint.restaurant_id?.restaurant_name || "Outlet"} — {complaint.issue_category}
                  </p>
                  <p className="text-xs text-slate-500">
                    {complaint.ticket_code} • {formatDate(complaint.createdAt)}
                  </p>
                </div>
                <span className="badge-neutral shrink-0">{complaint.status}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Report modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report a food safety issue"
        subtitle="Pick the outlet and describe what happened."
        icon={<MessageSquareWarning className="h-4 w-4" />}
      >
        <form onSubmit={submitComplaint} className="space-y-4">
          <FormError message={reportError} />

          <Field label="Outlet" htmlFor="report-restaurant" required>
            <select
              id="report-restaurant"
              required
              className="input"
              value={reportForm.restaurant_id}
              onChange={(event) =>
                setReportForm((current) => ({ ...current, restaurant_id: event.target.value }))
              }
            >
              <option value="">Select an outlet…</option>
              {restaurants.map((restaurant) => (
                <option key={restaurant._id} value={restaurant._id}>
                  {restaurant.restaurant_name} — {restaurant.location_gate}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Issue category" htmlFor="report-category" required>
            <select
              id="report-category"
              className="input"
              value={reportForm.issue_category}
              onChange={(event) =>
                setReportForm((current) => ({ ...current, issue_category: event.target.value }))
              }
            >
              {COMPLAINT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Details" htmlFor="report-details" required hint="10–1500 characters.">
            <Input
              as="textarea"
              id="report-details"
              required
              minLength={10}
              maxLength={1500}
              rows={5}
              placeholder="What did you order and what was wrong with it?"
              value={reportForm.details}
              onChange={(event) =>
                setReportForm((current) => ({ ...current, details: event.target.value }))
              }
            />
          </Field>

          <ImageUploader
            label="Photo evidence (optional)"
            value={reportForm.photo}
            onChange={(photo) => setReportForm((current) => ({ ...current, photo }))}
            previewClassName="h-36 w-full"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setReportOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-danger" disabled={reportBusy}>
              {reportBusy ? "Submitting…" : "Submit complaint"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}