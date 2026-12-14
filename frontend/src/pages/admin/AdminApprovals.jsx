import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  MapPin,
  Phone,
  ShieldCheck,
  ShieldX,
  Store,
  UtensilsCrossed,
  XCircle,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field } from "../../components/ui/Form";
import { adminApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { approvalStatusStyle } from "../../utils/constants";
import { formatDate } from "../../utils/format";

const TABS = [
  { value: "pending", label: "Pending review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const DECISIONS = {
  approved: {
    title: "Approve this outlet",
    confirmLabel: "Approve outlet",
    button: "btn-primary",
    icon: <CheckCircle2 className="h-4 w-4" />,
    noteRequired: false,
  },
  rejected: {
    title: "Reject this outlet",
    confirmLabel: "Reject outlet",
    button: "btn-danger",
    icon: <XCircle className="h-4 w-4" />,
    noteRequired: true,
  },
  pending: {
    title: "Re-open this review",
    confirmLabel: "Send back to pending",
    button: "btn-secondary",
    icon: <History className="h-4 w-4" />,
    noteRequired: false,
  },
};

export default function AdminApprovals() {
  const toast = useToast();

  const [tab, setTab] = useState("pending");
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRestaurants(await adminApi.restaurants({ status: tab }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const openDecision = (restaurant, nextStatus) => {
    setDecision({ restaurant, status: nextStatus });
    setNote(nextStatus === "approved" ? "" : restaurant.approval_note || "");
    setFormError("");
  };

  const closeDecision = () => {
    setDecision(null);
    setNote("");
    setFormError("");
  };

  const submitDecision = async (event) => {
    event.preventDefault();
    if (!decision) return;

    const config = DECISIONS[decision.status];
    const trimmed = note.trim();
    if (config.noteRequired && trimmed.length < 5) {
      setFormError("A rejection reason of at least 5 characters is required.");
      return;
    }

    setBusy(true);
    setFormError("");
    try {
      await adminApi.reviewRestaurant(decision.restaurant._id, {
        approval_status: decision.status,
        approval_note: trimmed,
      });
      toast.success(
        decision.status === "approved"
          ? `${decision.restaurant.restaurant_name} is now live for students.`
          : decision.status === "rejected"
            ? `${decision.restaurant.restaurant_name} was rejected.`
            : `${decision.restaurant.restaurant_name} is back in the review queue.`,
      );
      closeDecision();
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const activeConfig = decision ? DECISIONS[decision.status] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outlet approvals"
        subtitle="Every outlet needs a recorded licence decision before students can find it. Approving a never-inspected outlet puts it Under Observation."
        icon={<ShieldCheck className="h-5 w-5" />}
        breadcrumb="Admin"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={tab === item.value ? "btn-primary" : "btn-outline"}
                onClick={() => setTab(item.value)}
                aria-pressed={tab === item.value}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {TABS.map((item) => (
          <StatCard
            key={item.value}
            label={item.label}
            value={tab === item.value ? restaurants.length : "—"}
            hint={tab === item.value ? "Currently loaded list" : "Switch to this tab to count"}
            icon={
              item.value === "approved" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : item.value === "rejected" ? (
                <XCircle className="h-5 w-5" />
              ) : (
                <Clock className="h-5 w-5" />
              )
            }
            tone={tab === item.value ? "rose" : "slate"}
            onClick={() => setTab(item.value)}
            active={tab === item.value}
          />
        ))}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading outlets…" rows={4} />
        </div>
      ) : restaurants.length === 0 ? (
        <EmptyState
          title={
            tab === "pending"
              ? "Nothing waiting for review"
              : tab === "approved"
                ? "No approved outlets yet"
                : "No rejected applications"
          }
          description={
            tab === "pending"
              ? "Every submitted outlet has a licence decision recorded. New registrations will appear here automatically."
              : tab === "approved"
                ? "Approving an outlet publishes it to the student catalogue immediately."
                : "Rejected applications stay hidden from students until you re-open the review."
          }
          icon={<ShieldCheck className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {restaurants.map((restaurant) => {
            const owner = restaurant.owner_id;
            return (
              <article key={restaurant._id} className="card-hover overflow-hidden">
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
                  <span className="absolute right-3 top-3">
                    <span className={approvalStatusStyle(restaurant.approval_status)}>
                      {restaurant.approval_status}
                    </span>
                  </span>
                </div>

                <div className="space-y-3 p-5">
                  <div>
                    <h3 className="font-semibold text-slate-900">{restaurant.restaurant_name}</h3>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {restaurant.location_gate}
                    </p>
                    {restaurant.address && (
                      <p className="mt-1 text-xs text-slate-500">{restaurant.address}</p>
                    )}
                    {restaurant.approval_status === "pending" && restaurant.resubmitted_at && (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                        <span className="font-semibold">
                          Resubmitted {formatDate(restaurant.resubmitted_at)}
                          {restaurant.resubmission_count > 1 ? ` (×${restaurant.resubmission_count})` : ""}
                        </span>
                        {restaurant.resubmission_reason ? ` — ${restaurant.resubmission_reason}` : ""}
                      </p>
                    )}
                  </div>

                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">
                        Trade licence
                      </dt>
                      <dd className="mt-1 font-medium text-slate-800">
                        {restaurant.trade_license || "—"}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">
                        Opening hours
                      </dt>
                      <dd className="mt-1 font-medium text-slate-800">
                        {restaurant.opening_hours || "Not stated"}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">Contact</dt>
                      <dd className="mt-1 flex items-center gap-1.5 font-medium text-slate-800">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {restaurant.contact_phone || owner?.phone || "—"}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">
                        Submitted
                      </dt>
                      <dd className="mt-1 font-medium text-slate-800">
                        {formatDate(restaurant.createdAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Owner
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {owner?.full_name || "Owner account removed"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {owner?.email || "—"}
                      {owner?.phone ? ` • ${owner.phone}` : ""}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {owner?.staff_id && <span className="badge-neutral">{owner.staff_id}</span>}
                      {owner?.account_status && (
                        <span
                          className={
                            owner.account_status === "suspended" ? "badge-danger" : "badge-safe"
                          }
                        >
                          {owner.account_status}
                        </span>
                      )}
                    </p>
                  </div>

                  {restaurant.approval_note && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <span className="font-semibold">Decision note:</span> {restaurant.approval_note}
                    </p>
                  )}

                  {restaurant.reviewed_by?.full_name && (
                    <p className="text-xs text-slate-500">
                      Reviewed by {restaurant.reviewed_by.full_name}
                      {restaurant.reviewed_at ? ` on ${formatDate(restaurant.reviewed_at)}` : ""}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {restaurant.approval_status !== "approved" && (
                      <button
                        type="button"
                        className="btn-primary py-2 text-xs"
                        onClick={() => openDecision(restaurant, "approved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {restaurant.approval_status !== "rejected" && (
                      <button
                        type="button"
                        className="btn-danger py-2 text-xs"
                        onClick={() => openDecision(restaurant, "rejected")}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    )}
                    {restaurant.approval_status !== "pending" && (
                      <button
                        type="button"
                        className="btn-outline py-2 text-xs"
                        onClick={() => openDecision(restaurant, "pending")}
                      >
                        <History className="h-3.5 w-3.5" /> Re-open review
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(decision)}
        onClose={closeDecision}
        title={activeConfig?.title}
        subtitle={decision?.restaurant?.restaurant_name}
        icon={activeConfig?.icon}
      >
        {decision && (
          <form onSubmit={submitDecision} className="space-y-4">
            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {formError}
              </div>
            )}

            {decision.status === "approved" && !decision.restaurant.last_inspected && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs leading-relaxed text-amber-900">
                  This outlet has never been inspected, so approving it automatically sets its safety
                  grade to <span className="font-semibold">Under Observation</span>. Students will see
                  that grade until a monitoring officer completes the first inspection.
                </p>
              </div>
            )}

            {decision.status === "approved" && decision.restaurant.last_inspected && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                Last inspected {formatDate(decision.restaurant.last_inspected)} — the existing safety
                grade is kept when you approve.
              </p>
            )}

            {decision.status === "rejected" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                <ShieldX className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <p className="text-xs leading-relaxed text-rose-900">
                  The outlet stays hidden from students. The owner sees this reason on their overview
                  page, so explain exactly what must be corrected.
                </p>
              </div>
            )}

            {decision.status === "pending" && (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                Re-opening the review hides the outlet from students again and returns it to the
                pending queue.
              </p>
            )}

            <Field
              label={decision.status === "rejected" ? "Rejection reason" : "Decision note"}
              htmlFor="approval-note"
              required={Boolean(activeConfig?.noteRequired)}
              hint={
                activeConfig?.noteRequired
                  ? "Mandatory — shared with the owner. 5–500 characters."
                  : "Optional — stored on the outlet record. Up to 500 characters."
              }
            >
              <textarea
                id="approval-note"
                className="input min-h-[6rem] resize-y"
                maxLength={500}
                rows={4}
                required={Boolean(activeConfig?.noteRequired)}
                placeholder={
                  decision.status === "rejected"
                    ? "e.g. Trade licence number does not match the uploaded document."
                    : "e.g. Licence verified against the university vendor register."
                }
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" className="btn-outline" onClick={closeDecision}>
                Cancel
              </button>
              <button type="submit" className={activeConfig?.button} disabled={busy}>
                {busy ? "Saving…" : activeConfig?.confirmLabel}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Store className="h-3.5 w-3.5" />
        Owners are notified through their dashboard; the recorded note appears against the outlet.
      </p>
    </div>
  );
}
