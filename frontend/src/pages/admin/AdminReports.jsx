import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  MessageSquareWarning,
  ShieldAlert,
  Star,
  TrendingUp,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge, { HygieneMeter } from "../../components/SafetyBadge";
import RatingStars from "../../components/RatingStars";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { adminApi } from "../../services/endpoints";
import { gradeStyle } from "../../utils/constants";

/** Horizontal pure-CSS bar chart with a normalised scale and value labels. */
function BarChart({ title, description, rows, barClass, ariaLabel }) {
  const max = rows.reduce((peak, row) => Math.max(peak, Number(row.count) || 0), 0);

  return (
    <section className="card overflow-hidden">
      <header className="border-b border-slate-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </header>
      <div className="space-y-4 p-5">
        {max === 0 ? (
          <EmptyState
            compact
            title="No data recorded yet"
            description="Nothing has been logged for this breakdown, so there is no chart to draw."
            icon={<BarChart3 className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-4" role="img" aria-label={ariaLabel}>
            {rows.map((row) => {
              const value = Number(row.count) || 0;
              const width = Math.round((value / max) * 100);
              return (
                <div key={row.key}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="font-semibold text-slate-600">
                      {value} outlet{value === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${barClass(row)}`}
                      style={{ width: `${Math.max(width, value > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default function AdminReports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setReport(await adminApi.reports());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const safetyRows = useMemo(
    () =>
      (report?.safety_breakdown || []).map((row) => ({
        key: row.safety_status || "unknown",
        label: row.safety_status || "Unrecorded",
        count: Number(row.count) || 0,
        status: row.safety_status,
      })),
    [report],
  );

  const gateRows = useMemo(
    () =>
      (report?.gate_breakdown || []).map((row) => ({
        key: row.location_gate || "unknown",
        label: row.location_gate || "Unassigned gate",
        count: Number(row.count) || 0,
      })),
    [report],
  );

  const totals = useMemo(() => {
    const sum = (rows) => rows.reduce((total, row) => total + (Number(row.count) || 0), 0);
    const safetyTotal = sum(safetyRows);
    const gateTotal = sum(gateRows);
    return {
      safetyTotal,
      gateTotal,
      gates: gateRows.length,
      complaints: sum(
        (report?.most_complained || []).map((row) => ({ count: row.complaint_count })),
      ),
      reviews: (report?.top_rated || []).reduce(
        (total, row) => total + (Number(row.rating_count) || 0),
        0,
      ),
      inspections: (report?.recent_inspections || []).length,
    };
  }, [safetyRows, gateRows, report]);

  const mostComplained = report?.most_complained || [];
  const topRated = report?.top_rated || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & analytics"
        subtitle="Safety distribution, complaint hotspots, gate coverage and top-rated outlets — computed live from the portal database."
        icon={<BarChart3 className="h-5 w-5" />}
        breadcrumb="Admin"
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Building reports…" rows={4} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard
              label="Outlets in safety chart"
              value={totals.safetyTotal}
              hint="Across every safety grade"
              icon={<ShieldAlert className="h-5 w-5" />}
              tone="rose"
            />
            <StatCard
              label="Approved outlets by gate"
              value={totals.gateTotal}
              hint={`${totals.gates} gate${totals.gates === 1 ? "" : "s"} covered`}
              icon={<BarChart3 className="h-5 w-5" />}
              tone="sky"
            />
            <StatCard
              label="Complaints (hotspot list)"
              value={totals.complaints}
              hint="Top 5 complained outlets"
              icon={<MessageSquareWarning className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Reviews (top rated)"
              value={totals.reviews}
              hint="Reviews on the top 5 outlets"
              icon={<Star className="h-5 w-5" />}
              tone="violet"
            />
            <StatCard
              label="Recent inspections"
              value={totals.inspections}
              hint="Most recent field visits"
              icon={<Activity className="h-5 w-5" />}
              tone="emerald"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <BarChart
              title="Safety breakdown"
              description="How every outlet on the portal is currently graded."
              rows={safetyRows}
              barClass={(row) => gradeStyle(row.status).bar}
              ariaLabel={`Safety breakdown across ${totals.safetyTotal} outlets: ${safetyRows
                .map((row) => `${row.label} ${row.count}`)
                .join(", ")}`}
            />

            <BarChart
              title="Outlets per gate"
              description="Approved outlets grouped by campus gate or food court."
              rows={gateRows}
              barClass={() => "bg-rose-500"}
              ariaLabel={`Approved outlets per gate: ${gateRows
                .map((row) => `${row.label} ${row.count}`)
                .join(", ")}`}
            />
          </div>

          <section className="card overflow-hidden">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Most complained outlets</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Only outlets with at least one recorded complaint appear here.
                </p>
              </div>
              <TrendingUp className="h-4 w-4 text-slate-400" />
            </header>
            {mostComplained.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  compact
                  title="No complaints recorded"
                  description="No outlet currently carries a complaint count, which is a good sign."
                  icon={<MessageSquareWarning className="h-6 w-6" />}
                />
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Outlet</th>
                      <th>Gate</th>
                      <th>Complaints</th>
                      <th>Safety</th>
                      <th>Hygiene score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mostComplained.map((row) => (
                      <tr key={row._id}>
                        <td className="font-medium text-slate-800">{row.restaurant_name}</td>
                        <td className="text-slate-600">{row.location_gate || "—"}</td>
                        <td>
                          <span className="badge-danger">{row.complaint_count ?? 0}</span>
                        </td>
                        <td>
                          <SafetyBadge grade={row.safety_status} />
                        </td>
                        <td className="w-40">
                          <HygieneMeter score={row.hygiene_score} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Top rated outlets</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Highest student ratings among approved outlets with at least one review.
                </p>
              </div>
              <Star className="h-4 w-4 text-slate-400" />
            </header>
            {topRated.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  compact
                  title="No ratings yet"
                  description="Student reviews will populate this leaderboard as soon as they start rating outlets."
                  icon={<Star className="h-6 w-6" />}
                />
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Outlet</th>
                      <th>Rating</th>
                      <th>Reviews</th>
                      <th>Hygiene score</th>
                      <th>Safety</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topRated.map((row) => (
                      <tr key={row._id}>
                        <td className="font-medium text-slate-800">{row.restaurant_name}</td>
                        <td className="whitespace-nowrap">
                          <RatingStars value={row.rating_average || 0} count={row.rating_count} />
                        </td>
                        <td className="text-slate-600">{row.rating_count ?? 0}</td>
                        <td className="w-40">
                          <HygieneMeter score={row.hygiene_score} />
                        </td>
                        <td>
                          <SafetyBadge grade={row.safety_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
