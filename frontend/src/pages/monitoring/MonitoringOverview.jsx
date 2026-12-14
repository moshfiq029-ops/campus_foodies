import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CircleSlash,
  ClipboardCheck,
  Clock,
  FileWarning,
  Image as ImageIcon,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Truck,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { dashboardApi } from "../../services/endpoints";

export default function MonitoringOverview() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    dashboardApi
      .monitoring()
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const complaints = data?.complaints || {};
  const inspections = data?.inspections || {};
  const restaurants = data?.restaurants || {};
  const evidence = data?.evidence || {};

  const pending = complaints.pending ?? 0;
  const underInspection = complaints.under_inspection ?? 0;
  const resolved = complaints.resolved ?? 0;
  const dismissed = complaints.dismissed ?? 0;
  const awaitingEvidence = evidence.awaiting_verification ?? 0;
  const underObservation = restaurants.under_observation ?? 0;

  const queue = [
    {
      status: "Pending Verification",
      label: "Pending verification",
      value: pending,
      tone: "amber",
      icon: <Clock className="h-5 w-5" />,
      hint: pending === 0 ? "No tickets waiting" : "Triage these first",
    },
    {
      status: "Under Inspection",
      label: "Under inspection",
      value: underInspection,
      tone: "sky",
      icon: <Activity className="h-5 w-5" />,
      hint: underInspection === 0 ? "Nothing in the field" : "Field visits in progress",
    },
    {
      status: "Resolved",
      label: "Resolved",
      value: resolved,
      tone: "emerald",
      icon: <ShieldCheck className="h-5 w-5" />,
      hint: resolved === 0 ? "None closed yet" : "Closed with a finding",
    },
    {
      status: "Dismissed",
      label: "Dismissed",
      value: dismissed,
      tone: "slate",
      icon: <CircleSlash className="h-5 w-5" />,
      hint: dismissed === 0 ? "None dismissed" : "Closed without action",
    },
  ];

  const attention = [
    pending > 0 && {
      to: `/monitoring/grievances?status=${encodeURIComponent("Pending Verification")}`,
      label: `${pending} complaint${pending === 1 ? "" : "s"} awaiting verification`,
      hint: "Open the ticket, verify the story and move it to Under Inspection.",
      icon: <MessageSquareWarning className="h-4 w-4" />,
    },
    awaitingEvidence > 0 && {
      to: "/monitoring/evidence?status=Submitted",
      label: `${awaitingEvidence} evidence upload${awaitingEvidence === 1 ? "" : "s"} unverified`,
      hint: "Mark each photo Verified or Rejected so the ticket can progress.",
      icon: <ImageIcon className="h-4 w-4" />,
    },
    underObservation > 0 && {
      to: "/monitoring/inspections?new=1",
      label: `${underObservation} outlet${underObservation === 1 ? "" : "s"} under observation`,
      hint: "Schedule a re-inspection and record the kitchen and storage scores.",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monitoring desk"
        subtitle="Your queue of grievances, evidence uploads and outlet hygiene records — everything the food safety cell acts on."
        icon={<ClipboardCheck className="h-5 w-5" />}
        actions={
          <>
            <Link to="/monitoring/inspections?new=1" className="btn-primary">
              <ClipboardCheck className="h-4 w-4" /> New inspection
            </Link>
            <Link to="/monitoring/grievances" className="btn-outline">
              Grievance queue
            </Link>
            <Link to="/monitoring/suppliers" className="btn-outline">
              <Truck className="h-4 w-4" /> Supplier audit
            </Link>
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading the monitoring dashboard…" rows={4} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {queue.map((item) => (
              <StatCard
                key={item.status}
                label={item.label}
                value={item.value}
                hint={item.hint}
                icon={item.icon}
                tone={item.tone}
                onClick={() =>
                  navigate(`/monitoring/grievances?status=${encodeURIComponent(item.status)}`)
                }
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="My inspections"
              value={inspections.mine ?? 0}
              hint={`${inspections.total ?? 0} logged by the whole team`}
              icon={<ClipboardCheck className="h-5 w-5" />}
              tone="violet"
              onClick={() => navigate("/monitoring/inspections")}
            />
            <StatCard
              label="Evidence to verify"
              value={awaitingEvidence}
              hint={awaitingEvidence === 0 ? "Queue is clear" : "Photos awaiting a decision"}
              icon={<ImageIcon className="h-5 w-5" />}
              tone="rose"
              onClick={() => navigate("/monitoring/evidence?status=Submitted")}
            />
            <StatCard
              label="Grade A outlets"
              value={restaurants.grade_a ?? 0}
              hint="Passed their latest inspection"
              icon={<ShieldCheck className="h-5 w-5" />}
              tone="emerald"
              onClick={() => navigate("/monitoring/safety")}
            />
            <StatCard
              label="Under observation"
              value={underObservation}
              hint={`${restaurants.suspended ?? 0} suspended`}
              icon={<ShieldAlert className="h-5 w-5" />}
              tone="amber"
              onClick={() => navigate("/monitoring/safety")}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="card overflow-hidden xl:col-span-2">
              <header className="border-b border-slate-100 px-5 py-3">
                <h2 className="text-sm font-semibold text-slate-800">What needs attention today</h2>
                <p className="text-xs text-slate-500">
                  Ranked by what is blocking a ticket from closing.
                </p>
              </header>

              {attention.length === 0 ? (
                <EmptyState
                  compact
                  title="Nothing urgent right now"
                  description="No pending grievances, no unverified evidence and no outlet under observation."
                  icon={<ShieldCheck className="h-5 w-5" />}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {attention.map((row) => (
                    <li key={row.to}>
                      <Link
                        to={row.to}
                        className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-slate-50"
                      >
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                          {row.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-slate-800">{row.label}</span>
                          <span className="block text-xs text-slate-500">{row.hint}</span>
                        </span>
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card overflow-hidden">
              <header className="border-b border-slate-100 px-5 py-3">
                <h2 className="text-sm font-semibold text-slate-800">Safety grades</h2>
                <p className="text-xs text-slate-500">Across approved campus outlets.</p>
              </header>
              <ul className="divide-y divide-slate-100">
                <li className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="badge-safe">
                    <ShieldCheck className="h-3.5 w-3.5" /> Grade A: Safe
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {restaurants.grade_a ?? 0}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="badge-warn">
                    <ShieldAlert className="h-3.5 w-3.5" /> Under Observation
                  </span>
                  <span className="text-sm font-bold text-slate-800">{underObservation}</span>
                </li>
                <li className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="badge-danger">
                    <ShieldX className="h-3.5 w-3.5" /> Suspended
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {restaurants.suspended ?? 0}
                  </span>
                </li>
              </ul>
              <div className="border-t border-slate-100 px-5 py-3">
                <Link to="/monitoring/safety" className="text-xs font-semibold text-emerald-600">
                  Review safety records →
                </Link>
              </div>
            </section>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <FileWarning className="h-4 w-4 text-slate-400" />
            <p className="flex-1 text-xs text-slate-500">
              Tickets waiting on you: {pending} pending, {underInspection} under inspection. Evidence
              awaiting review: {awaitingEvidence}.
            </p>
            <Link to="/monitoring/grievances?new=1" className="btn-outline py-2 text-xs">
              Open oldest pending ticket
            </Link>
          </div>
        </>
      )}
    </div>
  );
}