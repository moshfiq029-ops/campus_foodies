import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Eye,
  ImageOff,
  MapPin,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge from "../../components/SafetyBadge";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import ImageUploader from "../../components/ui/ImageUploader";
import { Field, FormError, FormGrid, Input } from "../../components/ui/Form";
import { complaintApi, inspectionApi, restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { SAFETY_GRADES } from "../../utils/constants";
import { formatDate, formatDateTime, truncate } from "../../utils/format";

const INSPECTION_TYPES = ["Routine", "Complaint Follow-up", "Re-inspection"];

const EMPTY_FORM = {
  restaurant_id: "",
  kitchen_score: "",
  storage_score: "",
  remarks: "",
  inspection_type: "Routine",
  decision_status: "",
  authority_note: "",
  complaint_id: "",
  evidence: null,
};

/** Mirrors `gradeFromScore` in backend/utils/validators.js. */
function gradeFromScore(score) {
  if (score >= 80) return SAFETY_GRADES[0];
  if (score >= 60) return SAFETY_GRADES[1];
  return SAFETY_GRADES[2];
}

export default function MonitoringInspections() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [inspections, setInspections] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [openComplaints, setOpenComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [restaurantId, setRestaurantId] = useState(() => searchParams.get("restaurant_id") || "");
  const [decision, setDecision] = useState("");
  const [mine, setMine] = useState(false);

  const [createOpen, setCreateOpen] = useState(() => searchParams.get("new") === "1");
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    restaurant_id: searchParams.get("restaurant_id") || "",
  }));
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (restaurantId) params.restaurant_id = restaurantId;
      if (decision) params.decision = decision;
      if (mine) params.mine = "true";
      const rows = await inspectionApi.list(params);
      setInspections(rows || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [restaurantId, decision, mine]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    restaurantApi
      .list({ approval_status: "approved", sort: "name", limit: 100 })
      .then((data) => {
        if (!cancelled) setOutlets(data?.restaurants || []);
      })
      .catch(() => {
        if (!cancelled) setOutlets([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    complaintApi
      .list({ status: "Under Inspection" })
      .then((rows) => {
        if (!cancelled) setOpenComplaints(rows || []);
      })
      .catch(() => {
        if (!cancelled) setOpenComplaints([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const total = useMemo(
    () => (Number(form.kitchen_score) || 0) + (Number(form.storage_score) || 0),
    [form.kitchen_score, form.storage_score],
  );
  const predictedGrade = form.decision_status || gradeFromScore(total);

  const counts = useMemo(() => {
    const byGrade = { [SAFETY_GRADES[0]]: 0, [SAFETY_GRADES[1]]: 0, [SAFETY_GRADES[2]]: 0 };
    inspections.forEach((item) => {
      if (byGrade[item.decision_status] !== undefined) byGrade[item.decision_status] += 1;
    });
    return byGrade;
  }, [inspections]);

  const linkableComplaints = useMemo(() => {
    if (!form.restaurant_id) return openComplaints;
    return openComplaints.filter(
      (item) => String(item.restaurant_id?._id || item.restaurant_id) === String(form.restaurant_id),
    );
  }, [openComplaints, form.restaurant_id]);

  const openCreate = (preset) => {
    setForm({ ...EMPTY_FORM, ...(preset || {}) });
    setFormError("");
    setCreateOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await inspectionApi.create({
        restaurant_id: form.restaurant_id,
        kitchen_score: Number(form.kitchen_score),
        storage_score: Number(form.storage_score),
        remarks: form.remarks.trim(),
        inspection_type: form.inspection_type || undefined,
        decision_status: form.decision_status || undefined,
        authority_note: form.authority_note.trim() || undefined,
        complaint_id: form.complaint_id || undefined,
        evidence: form.evidence || undefined,
      });
      toast.success(`Inspection recorded — ${predictedGrade} (${total}/100).`);
      setCreateOpen(false);
      setForm({ ...EMPTY_FORM });
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const scoresValid =
    form.kitchen_score !== "" &&
    form.storage_score !== "" &&
    Number(form.kitchen_score) >= 0 &&
    Number(form.kitchen_score) <= 50 &&
    Number(form.storage_score) >= 0 &&
    Number(form.storage_score) <= 50;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hygiene inspections"
        subtitle="Record kitchen and storage scores. The server grades the outlet from the total and updates its safety record."
        icon={<ClipboardCheck className="h-5 w-5" />}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={load}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <button type="button" className="btn-primary" onClick={() => openCreate()}>
              <Plus className="h-4 w-4" /> New inspection
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {SAFETY_GRADES.map((grade, index) => (
          <StatCard
            key={grade}
            label={grade}
            value={counts[grade] ?? 0}
            hint={counts[grade] === 0 ? "No outlet graded here" : "In the current filter"}
            icon={<CalendarDays className="h-5 w-5" />}
            tone={["emerald", "amber", "rose"][index]}
            onClick={() => setDecision((current) => (current === grade ? "" : grade))}
            active={decision === grade}
          />
        ))}
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <select
          className="input w-auto min-w-[14rem]"
          value={restaurantId}
          onChange={(event) => setRestaurantId(event.target.value)}
        >
          <option value="">All outlets</option>
          {outlets.map((outlet) => (
            <option key={outlet._id} value={outlet._id}>
              {outlet.restaurant_name}
            </option>
          ))}
        </select>

        <select
          className="input w-auto min-w-[12rem]"
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
        >
          <option value="">All decisions</option>
          {SAFETY_GRADES.map((grade) => (
            <option key={grade} value={grade}>
              {grade}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            checked={mine}
            onChange={(event) => setMine(event.target.checked)}
          />
          <span className="text-sm font-medium text-slate-700">Only mine</span>
        </label>

        {(restaurantId || decision || mine) && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setRestaurantId("");
              setDecision("");
              setMine(false);
            }}
          >
            <X className="h-4 w-4" /> Clear filters
          </button>
        )}

        <p className="text-xs text-slate-500 sm:ml-auto">
          {inspections.length} inspection{inspections.length === 1 ? "" : "s"}
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading inspection history…" rows={5} />
        </div>
      ) : inspections.length === 0 ? (
        <EmptyState
          title="No inspections recorded"
          description="Nothing matches these filters yet. Record a field visit to grade an outlet's kitchen and storage."
          icon={<ClipboardCheck className="h-6 w-6" />}
          action={
            <button type="button" className="btn-primary" onClick={() => openCreate()}>
              <Plus className="h-4 w-4" /> New inspection
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Outlet</th>
                <th>Officer</th>
                <th>Kitchen</th>
                <th>Storage</th>
                <th>Total</th>
                <th>Decision</th>
                <th>Remarks</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {inspections.map((item) => (
                <tr key={item._id}>
                  <td className="whitespace-nowrap text-slate-600">
                    {formatDate(item.inspected_at)}
                  </td>
                  <td>
                    <p className="font-medium text-slate-800">
                      {item.restaurant_id?.restaurant_name || "Outlet removed"}
                    </p>
                    <p className="text-xs text-slate-500">{item.restaurant_id?.location_gate}</p>
                  </td>
                  <td className="text-slate-600">
                    {item.officer_id?.full_name || "—"}
                    <span className="block text-xs text-slate-400">{item.officer_id?.staff_id}</span>
                  </td>
                  <td className="text-slate-600">{item.kitchen_score}</td>
                  <td className="text-slate-600">{item.storage_score}</td>
                  <td className="font-semibold text-slate-800">{item.total_score}</td>
                  <td>
                    <SafetyBadge grade={item.decision_status} />
                  </td>
                  <td className="max-w-[16rem] text-slate-600">{truncate(item.remarks, 60)}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-outline px-3 py-1.5 text-xs"
                      onClick={() => setDetail(item)}
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New inspection"
        subtitle="Kitchen + storage = hygiene score out of 100"
        icon={<ClipboardCheck className="h-4 w-4" />}
        size="lg"
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <Field label="Outlet" htmlFor="inspection-outlet" required>
            <Input
              as="select"
              id="inspection-outlet"
              value={form.restaurant_id}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  restaurant_id: event.target.value,
                  complaint_id: "",
                }))
              }
            >
              <option value="">Select an approved outlet…</option>
              {outlets.map((outlet) => (
                <option key={outlet._id} value={outlet._id}>
                  {outlet.restaurant_name} — {outlet.location_gate}
                </option>
              ))}
            </Input>
          </Field>

          <FormGrid>
            <Field
              label="Kitchen score"
              htmlFor="inspection-kitchen"
              required
              hint="0 to 50. Cleanliness, handling and preparation."
            >
              <Input
                id="inspection-kitchen"
                type="number"
                min="0"
                max="50"
                step="1"
                value={form.kitchen_score}
                onChange={(event) =>
                  setForm((current) => ({ ...current, kitchen_score: event.target.value }))
                }
              />
            </Field>

            <Field
              label="Storage score"
              htmlFor="inspection-storage"
              required
              hint="0 to 50. Cold chain, labelling and pest control."
            >
              <Input
                id="inspection-storage"
                type="number"
                min="0"
                max="50"
                step="1"
                value={form.storage_score}
                onChange={(event) =>
                  setForm((current) => ({ ...current, storage_score: event.target.value }))
                }
              />
            </Field>
          </FormGrid>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="badge-neutral">Total {scoresValid ? total : "—"}/100</span>
            <span className="text-xs text-slate-500">Implied grade</span>
            <SafetyBadge grade={predictedGrade} showScore={scoresValid} score={total} />
            {form.decision_status && (
              <span className="text-xs text-slate-500">
                Manually overridden — the server will use this decision.
              </span>
            )}
          </div>

          <Field
            label="Remarks"
            htmlFor="inspection-remarks"
            required
            hint="Between 10 and 1500 characters. Stored on the safety record."
          >
            <Input
              as="textarea"
              id="inspection-remarks"
              rows={4}
              maxLength={1500}
              placeholder="What did you observe in the kitchen and the store room?"
              value={form.remarks}
              onChange={(event) => setForm((current) => ({ ...current, remarks: event.target.value }))}
            />
          </Field>

          <FormGrid>
            <Field label="Inspection type" htmlFor="inspection-type">
              <Input
                as="select"
                id="inspection-type"
                value={form.inspection_type}
                onChange={(event) =>
                  setForm((current) => ({ ...current, inspection_type: event.target.value }))
                }
              >
                {INSPECTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Input>
            </Field>

            <Field
              label="Decision override"
              htmlFor="inspection-decision"
              hint="Leave on auto to let the total score decide the grade."
            >
              <Input
                as="select"
                id="inspection-decision"
                value={form.decision_status}
                onChange={(event) =>
                  setForm((current) => ({ ...current, decision_status: event.target.value }))
                }
              >
                <option value="">Auto (from score)</option>
                {SAFETY_GRADES.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </Input>
            </Field>
          </FormGrid>

          <Field
            label="Link an open grievance"
            htmlFor="inspection-complaint"
            hint={
              linkableComplaints.length === 0
                ? "No grievance for this outlet is currently under inspection."
                : "Closing this inspection resolves the linked ticket."
            }
          >
            <Input
              as="select"
              id="inspection-complaint"
              value={form.complaint_id}
              onChange={(event) =>
                setForm((current) => ({ ...current, complaint_id: event.target.value }))
              }
            >
              <option value="">Not linked</option>
              {linkableComplaints.map((complaint) => (
                <option key={complaint._id} value={complaint._id}>
                  {complaint.ticket_code} — {complaint.restaurant_id?.restaurant_name || "Outlet"}{" "}
                  ({complaint.issue_category})
                </option>
              ))}
            </Input>
          </Field>

          {form.complaint_id && (
            <Field
              label="Authority note"
              htmlFor="inspection-note"
              hint="Optional, up to 800 characters. Used as the resolution note on the linked ticket."
            >
              <Input
                as="textarea"
                id="inspection-note"
                rows={3}
                maxLength={800}
                placeholder="How was the grievance resolved by this inspection?"
                value={form.authority_note}
                onChange={(event) =>
                  setForm((current) => ({ ...current, authority_note: event.target.value }))
                }
              />
            </Field>
          )}

          <ImageUploader
            label="Inspection photo (optional)"
            value={form.evidence}
            onChange={(evidence) => setForm((current) => ({ ...current, evidence }))}
            previewClassName="h-40 w-full"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving || !form.restaurant_id || !scoresValid || form.remarks.trim().length < 10}
            >
              {saving ? "Saving…" : "Record inspection"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Inspection detail"
        subtitle={detail?.restaurant_id?.restaurant_name}
        icon={<ClipboardCheck className="h-4 w-4" />}
        size="md"
        footer={
          <button type="button" className="btn-outline" onClick={() => setDetail(null)}>
            Close
          </button>
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <SafetyBadge grade={detail.decision_status} size="lg" showScore score={detail.total_score} />
              <span className="badge-info">{detail.inspection_type}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Inspected
                </p>
                <p className="mt-1 text-sm text-slate-800">{formatDateTime(detail.inspected_at)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Officer
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  {detail.officer_id?.full_name || "—"}{" "}
                  <span className="text-xs text-slate-500">{detail.officer_id?.staff_id}</span>
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Scores
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  Kitchen {detail.kitchen_score}/50 • Storage {detail.storage_score}/50 •{" "}
                  <strong>{detail.total_score}/100</strong>
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Outlet
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-800">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {detail.restaurant_id?.location_gate || "—"}
                </p>
              </div>
            </div>

            <div>
              <p className="label">Remarks</p>
              <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700">
                {detail.remarks}
              </p>
            </div>

            {detail.complaint_id?.ticket_code && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                  Linked grievance
                </p>
                <p className="mt-1 text-sm text-sky-900">
                  <span className="font-mono font-semibold">{detail.complaint_id.ticket_code}</span>{" "}
                  — {detail.complaint_id.status}
                </p>
              </div>
            )}

            {detail.evidence_photo ? (
              <a
                href={assetUrl(detail.evidence_photo)}
                target="_blank"
                rel="noreferrer"
                className="block h-52 w-full overflow-hidden rounded-xl border border-slate-200"
              >
                <img
                  src={assetUrl(detail.evidence_photo)}
                  alt="Inspection evidence"
                  className="h-full w-full object-cover"
                />
              </a>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
                <ImageOff className="h-4 w-4" /> No photo was attached to this inspection.
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {detail.restaurant_id?._id && (
                <Link
                  to={`/monitoring/inspections?restaurant_id=${detail.restaurant_id._id}`}
                  className="btn-outline py-2 text-xs"
                  onClick={() => setDetail(null)}
                >
                  <Eye className="h-3.5 w-3.5" /> All visits to this outlet
                </Link>
              )}
              <Link
                to="/monitoring/safety"
                className="btn-outline py-2 text-xs"
                onClick={() => setDetail(null)}
              >
                Safety records <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}