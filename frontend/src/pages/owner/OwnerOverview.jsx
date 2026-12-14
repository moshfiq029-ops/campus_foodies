import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ClipboardCheck,
  Eye,
  LayoutDashboard,
  Megaphone,
  MessageSquareText,
  MessageSquareWarning,
  ShieldCheck,
  Star,
  Tag,
  UtensilsCrossed,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge from "../../components/SafetyBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { dashboardApi } from "../../services/endpoints";
import { approvalStatusStyle, complaintStatusStyle } from "../../utils/constants";
import { formatDate, formatDateTime } from "../../utils/format";

export default function OwnerOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    dashboardApi
      .owner()
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (loading) {
    return (
      <div className="card">
        <LoadingState label="Loading your restaurant overview…" rows={4} />
      </div>
    );
  }

  const restaurants = data?.restaurants || [];
  const stats = data?.stats;
  const safety = stats?.safety || [];

  if (restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Restaurant partner overview"
          subtitle="Register your campus outlet to start publishing a menu and receiving students."
          icon={<LayoutDashboard className="h-5 w-5" />}
        />
        <EmptyState
          title="You have not registered an outlet yet"
          description="Create your outlet with its trade licence and gate location. A university admin reviews and approves it before it appears to students."
          icon={<UtensilsCrossed className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  const pendingApproval = restaurants.filter((item) => item.approval_status === "pending");
  const averageHygiene = safety.length
    ? Math.round(safety.reduce((sum, row) => sum + (row.hygiene_score || 0), 0) / safety.length)
    : null;
  const hygieneHint = averageHygiene === null ? "Not inspected yet" : `Hygiene score ${averageHygiene}/100`;
  const gradeTone = { "Grade A: Safe": "emerald", "Under Observation": "amber", Suspended: "rose" };
  const safetySummary =
    restaurants.length === 1
      ? {
          value: restaurants[0].safety_status,
          tone: gradeTone[restaurants[0].safety_status] || "slate",
          hint: hygieneHint,
        }
      : {
          value: `${restaurants.filter((item) => item.safety_status === "Grade A: Safe").length} of ${restaurants.length} Grade A`,
          tone: restaurants.some((item) => item.safety_status === "Suspended") ? "rose" : "emerald",
          hint: averageHygiene === null ? "Not inspected yet" : `Average hygiene ${averageHygiene}/100`,
        };
  const rejected = restaurants.filter((item) => item.approval_status === "rejected");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restaurant partner overview"
        subtitle="Everything students see about your outlet, plus the hygiene record the monitoring team keeps."
        icon={<LayoutDashboard className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/owner/public-profile" className="btn-outline">
              <Eye className="h-4 w-4" /> View my profile
            </Link>
            <Link to="/owner/posts" className="btn-primary">
              <Megaphone className="h-4 w-4" /> Create post
            </Link>
          </div>
        }
      />

      {pendingApproval.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">
              {pendingApproval.length} outlet{pendingApproval.length === 1 ? "" : "s"} awaiting admin approval
            </p>
            <p className="mt-0.5 text-amber-800">
              {pendingApproval.map((item) => item.restaurant_name).join(", ")} will not appear in student
              search until a university admin approves the trade licence.
            </p>
          </div>
        </div>
      )}

      {rejected.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <p className="text-sm font-semibold text-rose-900">
            {rejected.length} outlet{rejected.length === 1 ? "" : "s"} rejected
          </p>
          {rejected.map((item) => (
            <p key={item._id} className="mt-1 text-sm text-rose-800">
              <span className="font-medium">{item.restaurant_name}</span>
              {item.approval_note ? ` — ${item.approval_note}` : ""}
            </p>
          ))}
          <p className="mt-1.5 text-xs text-rose-700">
            Correct the details in <span className="font-medium">My Outlets</span> and the admin can re-review
            your application.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Profile views"
          value={stats?.profile_views ?? 0}
          icon={<Eye className="h-5 w-5" />}
          tone="sky"
          hint="Visits by students and visitors (your own are not counted)"
        />
        <StatCard
          label="Posts"
          value={stats?.posts ?? 0}
          icon={<Megaphone className="h-5 w-5" />}
          tone="violet"
          hint="Published on your profile"
        />
        <StatCard
          label="Food items"
          value={stats?.menu_items ?? 0}
          icon={<UtensilsCrossed className="h-5 w-5" />}
          hint="On your public menu"
        />
        <StatCard
          label="Reviews"
          value={stats?.reviews ?? 0}
          icon={<MessageSquareText className="h-5 w-5" />}
          tone="amber"
          hint={`${stats?.rating_count ?? 0} visible to students`}
        />
        <StatCard
          label="Average rating"
          value={stats?.rating_count ? `${Number(stats.rating_average).toFixed(1)} / 5` : "No ratings"}
          icon={<Star className="h-5 w-5" />}
          tone="amber"
          hint={stats?.rating_count ? `From ${stats.rating_count} student review${stats.rating_count === 1 ? "" : "s"}` : "Ratings appear once students review you"}
        />
        <StatCard
          label="Active offers"
          value={stats?.active_offers ?? 0}
          icon={<Tag className="h-5 w-5" />}
        />
        <StatCard
          label="Food safety status"
          value={safetySummary.value}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone={safetySummary.tone}
          hint={safetySummary.hint}
        />
        <StatCard
          label="Open complaints"
          value={stats?.complaints?.open ?? 0}
          hint={`${stats?.complaints?.total ?? 0} total received`}
          icon={<MessageSquareWarning className="h-5 w-5" />}
          tone="rose"
        />
      </div>

      {/* Outlets */}
      <section className="card overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-800">My outlets</h2>
          <Link to="/owner/outlets" className="text-xs font-semibold text-emerald-600">
            Manage →
          </Link>
        </header>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Outlet</th>
                <th>Gate</th>
                <th>Approval</th>
                <th>Safety</th>
                <th className="text-right">Hygiene</th>
                <th className="text-right">Rating</th>
              </tr>
            </thead>
            <tbody>
              {restaurants.map((restaurant) => (
                <tr key={restaurant._id}>
                  <td>
                    <Link
                      to={`/restaurants/${restaurant._id}`}
                      className="font-medium text-slate-800 hover:text-emerald-700"
                    >
                      {restaurant.restaurant_name}
                    </Link>
                    <p className="text-xs text-slate-500">since {formatDate(restaurant.createdAt)}</p>
                  </td>
                  <td className="text-slate-600">{restaurant.location_gate}</td>
                  <td>
                    <span className={approvalStatusStyle(restaurant.approval_status)}>
                      {restaurant.approval_status}
                    </span>
                  </td>
                  <td>
                    <SafetyBadge grade={restaurant.safety_status} />
                  </td>
                  <td className="text-right font-semibold text-slate-700">
                    {restaurant.hygiene_score}/100
                  </td>
                  <td className="text-right text-slate-600">
                    {Number(restaurant.rating_average || 0).toFixed(1)}
                    <span className="text-xs text-slate-400"> ({restaurant.rating_count || 0})</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="card overflow-hidden">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-800">Latest student complaints</h2>
            <Link to="/owner/complaints" className="text-xs font-semibold text-emerald-600">
              View all →
            </Link>
          </header>
          {data.recent_complaints.length === 0 ? (
            <EmptyState
              compact
              title="No complaints on record"
              description="Students have not reported an issue with your outlet."
              icon={<MessageSquareWarning className="h-5 w-5" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recent_complaints.slice(0, 6).map((complaint) => (
                <li key={complaint._id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {complaint.issue_category}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {complaint.ticket_code} • {complaint.restaurant_id?.restaurant_name} •{" "}
                        {formatDate(complaint.createdAt)}
                      </p>
                    </div>
                    <span className={`${complaintStatusStyle(complaint.status)} shrink-0`}>
                      {complaint.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-800">Hygiene inspection history</h2>
            <Link to="/owner/photos" className="text-xs font-semibold text-emerald-600">
              Photos →
            </Link>
          </header>
          {data.inspections.length === 0 ? (
            <EmptyState
              compact
              title="No inspections yet"
              description="A monitoring officer will schedule a first hygiene inspection after approval."
              icon={<ClipboardCheck className="h-5 w-5" />}
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Officer</th>
                    <th className="text-right">Score</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {data.inspections.slice(0, 6).map((inspection) => (
                    <tr key={inspection._id}>
                      <td className="text-slate-600">{formatDateTime(inspection.inspected_at)}</td>
                      <td className="text-slate-600">{inspection.officer_id?.full_name || "—"}</td>
                      <td className="text-right font-semibold text-slate-700">{inspection.total_score}</td>
                      <td>
                        <SafetyBadge grade={inspection.decision_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-800">Live offers</h2>
          <Link to="/owner/offers" className="text-xs font-semibold text-emerald-600">
            Manage offers →
          </Link>
        </header>
        {data.offers.length === 0 ? (
          <EmptyState
            compact
            title="No live offers"
            description="Publish a discount to appear in the student offers feed."
            icon={<Tag className="h-5 w-5" />}
            action={
              <Link to="/owner/offers?new=1" className="btn-primary">
                Create an offer
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.offers.map((offer) => (
              <li key={offer._id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{offer.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {offer.restaurant_id?.restaurant_name} • valid until {formatDate(offer.valid_until)}
                  </p>
                </div>
                <span className="badge-safe shrink-0">
                  {offer.discount_percent > 0 ? `${offer.discount_percent}% off` : "Special"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}