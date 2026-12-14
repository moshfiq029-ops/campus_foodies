import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, Info, ShieldCheck, TriangleAlert } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge, { HygieneMeter } from "../../components/SafetyBadge";
import OutletSelect from "../../components/ui/OutletSelect";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { formatDate, formatDateTime } from "../../utils/format";

export default function OwnerSafety() {
  const {
    restaurants,
    selectedId,
    setSelectedId,
    loading: outletsLoading,
    error: outletError,
    reload,
  } = useOwnedOutlets();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!selectedId) {
      setData(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setData(await restaurantApi.safetyRecords(selectedId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    load();
  }, [load]);

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Food safety" icon={<ShieldCheck className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Safety records are attached to an outlet profile."
          icon={<ShieldCheck className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  const restaurant = data?.restaurant;
  const safety = data?.safety;
  const inspections = data?.inspections || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Food safety"
        subtitle="Your official hygiene record. Inspection results are recorded by the university monitoring team."
        icon={<ShieldCheck className="h-5 w-5" />}
        actions={
          <OutletSelect
            restaurants={restaurants}
            value={selectedId}
            onChange={setSelectedId}
            className="hidden sm:flex"
          />
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading || outletsLoading || !restaurant ? (
        <div className="card">
          <LoadingState label="Loading safety record…" rows={3} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Grade"
              value={restaurant.safety_status}
              icon={<ShieldCheck className="h-5 w-5" />}
              tone={
                restaurant.safety_status === "Grade A: Safe"
                  ? "emerald"
                  : restaurant.safety_status === "Suspended"
                    ? "rose"
                    : "amber"
              }
            />
            <StatCard
              label="Hygiene score"
              value={`${restaurant.hygiene_score}/100`}
              icon={<ClipboardCheck className="h-5 w-5" />}
              tone="sky"
            />
            <StatCard
              label="Inspections"
              value={safety?.inspection_count ?? inspections.length}
              icon={<ClipboardCheck className="h-5 w-5" />}
              hint={restaurant.last_inspected ? `Last ${formatDate(restaurant.last_inspected)}` : "None yet"}
            />
            <StatCard
              label="Open complaints"
              value={data.open_complaints ?? 0}
              icon={<TriangleAlert className="h-5 w-5" />}
              tone="rose"
            />
          </div>

          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Current standing</h3>
                <p className="text-xs text-slate-500">
                  {restaurant.restaurant_name} — {restaurant.location_gate}
                </p>
              </div>
              <SafetyBadge
                grade={restaurant.safety_status}
                showScore
                score={restaurant.hygiene_score}
                size="lg"
              />
            </div>
            <HygieneMeter score={restaurant.hygiene_score} className="mt-4" />
            {safety?.last_remarks && (
              <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                <span className="font-semibold text-slate-700">Latest officer remarks: </span>
                {safety.last_remarks}
              </p>
            )}
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
            <div className="text-sm text-sky-900">
              <p className="font-semibold">Who sets this status?</p>
              <p className="mt-0.5 text-sky-800">
                Only the university monitoring team records inspection outcomes, and an admin can override a
                grade in exceptional cases. Your grade is shown to students on your public profile, so keep
                your kitchen compliant between visits.
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Officer</th>
                  <th>Kitchen</th>
                  <th>Storage</th>
                  <th>Total</th>
                  <th>Outcome</th>
                  <th>Evidence</th>
                </tr>
              </thead>
              <tbody>
                {inspections.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-sm text-slate-500">
                      No inspections have been recorded for this outlet yet.
                    </td>
                  </tr>
                ) : (
                  inspections.map((inspection) => (
                    <tr key={inspection._id}>
                      <td className="whitespace-nowrap">{formatDate(inspection.inspected_at)}</td>
                      <td className="whitespace-nowrap">{inspection.inspection_type}</td>
                      <td className="whitespace-nowrap">{inspection.officer_id?.full_name || "—"}</td>
                      <td>{inspection.kitchen_score}/50</td>
                      <td>{inspection.storage_score}/50</td>
                      <td className="font-semibold">{inspection.total_score}/100</td>
                      <td>
                        <SafetyBadge grade={inspection.decision_status} />
                      </td>
                      <td>
                        {inspection.evidence_photo ? (
                          <a
                            href={assetUrl(inspection.evidence_photo)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            View
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {inspections.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-800">Remarks history</h3>
              {inspections.map((inspection) => (
                <div key={inspection._id} className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-800">
                      {inspection.inspection_type} — {formatDateTime(inspection.inspected_at)}
                    </p>
                    <SafetyBadge grade={inspection.decision_status} showScore score={inspection.total_score} />
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{inspection.remarks}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}