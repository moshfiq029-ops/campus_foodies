import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  BarChart3,
  ClipboardCheck,
  LayoutDashboard,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Star,
  Store,
  UserShield,
  Users,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge from "../../components/SafetyBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { adminApi } from "../../services/endpoints";
import { formatDateTime } from "../../utils/format";

/** KPI block with a small heading so the dashboard reads as four groups. */
function KpiGroup({ title, description, icon, gridClassName = "lg:grid-cols-4", children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
          {icon}
        </span>
        <div>
          <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${gridClassName}`}>{children}</div>
    </section>
  );
}

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [kpis, digest] = await Promise.all([
        adminApi.stats(),
        adminApi.reports().catch(() => null),
      ]);
      setStats(kpis);
      setReports(digest);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const restaurants = stats?.restaurants;
  const users = stats?.users;
  const complaints = stats?.complaints;
  const recentInspections = reports?.recent_inspections || [];
  const mostComplained = reports?.most_complained || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="University admin control room"
        subtitle="Approve outlets, keep the user directory in order and watch the campus-wide food safety picture."
        icon={<LayoutDashboard className="h-5 w-5" />}
        breadcrumb="Admin"
        actions={
          <>
            <Link to="/admin/approvals" className="btn-primary">
              <ShieldCheck className="h-4 w-4" /> Review approvals
            </Link>
            <Link to="/admin/reports" className="btn-outline">
              <BarChart3 className="h-4 w-4" /> Download-free reports
            </Link>
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading system statistics…" rows={5} />
        </div>
      ) : (
        <>
          <KpiGroup
            title="Outlets"
            description="Every registered campus food outlet and its approval state"
            icon={<Store className="h-4 w-4" />}
          >
            <StatCard
              label="Total outlets"
              value={restaurants?.total ?? 0}
              hint="Including unapproved"
              icon={<Store className="h-5 w-5" />}
              tone="rose"
            />
            <StatCard
              label="Approved"
              value={restaurants?.approved ?? 0}
              hint="Visible to students"
              icon={<ShieldCheck className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              label="Pending"
              value={restaurants?.pending ?? 0}
              hint="Awaiting a licence decision"
              icon={<ShieldAlert className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Rejected"
              value={restaurants?.rejected ?? 0}
              hint="Hidden with a recorded reason"
              icon={<ShieldX className="h-5 w-5" />}
              tone="slate"
            />
          </KpiGroup>

          <KpiGroup
            title="Safety"
            description="Approved outlets by their current field-inspection grade"
            icon={<ShieldCheck className="h-4 w-4" />}
            gridClassName="lg:grid-cols-3"
          >
            <StatCard
              label="Grade A"
              value={restaurants?.grade_a ?? 0}
              hint="Passed the latest inspection"
              icon={<ShieldCheck className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              label="Under observation"
              value={restaurants?.under_observation ?? 0}
              hint="Improvement required"
              icon={<ShieldAlert className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Suspended"
              value={restaurants?.suspended ?? 0}
              hint="Blocked from serving students"
              icon={<ShieldX className="h-5 w-5" />}
              tone="rose"
            />
          </KpiGroup>

          <KpiGroup
            title="People"
            description="Registered accounts across the four portal roles"
            icon={<Users className="h-4 w-4" />}
            gridClassName="lg:grid-cols-5"
          >
            <StatCard
              label="Students"
              value={users?.students ?? 0}
              icon={<Users className="h-5 w-5" />}
              tone="sky"
            />
            <StatCard
              label="Owners"
              value={users?.owners ?? 0}
              icon={<Store className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Monitoring"
              value={users?.monitoring ?? 0}
              hint="Field officers"
              icon={<ClipboardCheck className="h-5 w-5" />}
              tone="violet"
            />
            <StatCard
              label="Admins"
              value={users?.admins ?? 0}
              icon={<UserShield className="h-5 w-5" />}
              tone="rose"
            />
            <StatCard
              label="Suspended accounts"
              value={users?.suspended ?? 0}
              hint={`${users?.total ?? 0} accounts in total`}
              icon={<ShieldX className="h-5 w-5" />}
              tone="slate"
            />
          </KpiGroup>

          <KpiGroup
            title="Activity"
            description="Grievances, reviews and inspections recorded by the system"
            icon={<Activity className="h-4 w-4" />}
            gridClassName="lg:grid-cols-5"
          >
            <StatCard
              label="Complaints"
              value={complaints?.total ?? 0}
              icon={<MessageSquareWarning className="h-5 w-5" />}
              tone="rose"
            />
            <StatCard
              label="Open complaints"
              value={complaints?.open ?? 0}
              hint="Pending or under inspection"
              icon={<ShieldAlert className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Resolved"
              value={complaints?.resolved ?? 0}
              hint={`${complaints?.dismissed ?? 0} dismissed`}
              icon={<ShieldCheck className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              label="Student reviews"
              value={stats?.reviews?.total ?? 0}
              icon={<Star className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Inspections"
              value={stats?.inspections?.total ?? 0}
              hint="Field visits logged"
              icon={<ClipboardCheck className="h-5 w-5" />}
              tone="sky"
            />
          </KpiGroup>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">Needs your attention</h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Link to="/admin/approvals" className="card-hover flex items-start gap-4 p-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Pending approvals
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{restaurants?.pending ?? 0}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Outlets still hidden from students until a decision is recorded.
                  </p>
                </div>
              </Link>

              <Link
                to="/admin/users?account_status=suspended"
                className="card-hover flex items-start gap-4 p-5"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                  <ShieldX className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Suspended accounts
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{users?.suspended ?? 0}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sign-in is blocked for these students, owners and staff.
                  </p>
                </div>
              </Link>

              <Link to="/admin/outlets" className="card-hover flex items-start gap-4 p-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 ring-1 ring-slate-200">
                  <BarChart3 className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Most complained outlets
                  </p>
                  {mostComplained.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">
                      No outlet has received a complaint yet.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1">
                      {mostComplained.slice(0, 3).map((outlet) => (
                        <li
                          key={outlet._id}
                          className="flex items-center justify-between gap-2 text-xs text-slate-600"
                        >
                          <span className="truncate">{outlet.restaurant_name}</span>
                          <span className="shrink-0 font-semibold text-slate-800">
                            {outlet.complaint_count}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Link>
            </div>
          </section>

          <section className="card overflow-hidden">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">Recent field inspections</h2>
                <p className="text-xs text-slate-500">
                  Latest visits logged by the monitoring team, newest first.
                </p>
              </div>
              <Link to="/admin/reports" className="text-xs font-semibold text-rose-600">
                Full reports →
              </Link>
            </header>

            {recentInspections.length === 0 ? (
              <EmptyState
                compact
                title="No inspections recorded yet"
                description="Officers from the field monitoring team log hygiene inspections here once outlets are approved."
                icon={<ClipboardCheck className="h-5 w-5" />}
              />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Outlet</th>
                      <th>Officer</th>
                      <th className="text-right">Score</th>
                      <th>Decision</th>
                      <th>Inspected</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentInspections.map((inspection) => (
                      <tr key={inspection._id}>
                        <td>
                          <span className="font-medium text-slate-800">
                            {inspection.restaurant_id?.restaurant_name || "Outlet removed"}
                          </span>
                          <p className="text-xs text-slate-500">
                            {inspection.restaurant_id?.location_gate || "—"}
                          </p>
                        </td>
                        <td className="text-slate-600">{inspection.officer_id?.full_name || "—"}</td>
                        <td className="text-right font-semibold text-slate-700">
                          {inspection.total_score ?? "—"}
                        </td>
                        <td>
                          <SafetyBadge grade={inspection.decision_status} />
                        </td>
                        <td className="text-slate-600">{formatDateTime(inspection.inspected_at)}</td>
                        <td className="max-w-xs truncate text-slate-600">
                          {inspection.remarks || "—"}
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
