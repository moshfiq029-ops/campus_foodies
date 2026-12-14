import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, Pencil, Percent, Plus, Tag, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import OutletSelect from "../../components/ui/OutletSelect";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { offerApi } from "../../services/endpoints";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { formatDate, toDateInput } from "../../utils/format";

/** Defaults the expiry to two weeks out so the form is never rejected on submit. */
function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + 14);
  return toDateInput(date);
}

const emptyOffer = () => ({
  title: "",
  description: "",
  discount_percent: "10",
  valid_until: defaultExpiry(),
  is_active: true,
});

export default function OwnerOffers() {
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const { restaurants, selected, selectedId, setSelectedId, loading: outletsLoading, error: outletError, reload } =
    useOwnedOutlets();

  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyOffer);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadOffers = useCallback(async () => {
    if (!selectedId) {
      setOffers([]);
      setNow(Date.now());
      return;
    }
    setLoading(true);
    setError("");
    try {
      const rows = await offerApi.listForRestaurant(selectedId);
      // Capture the clock with the data so expiry is stable across re-renders
      // instead of reading the current time while rendering.
      setOffers(rows);
      setNow(Date.now());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const openEditor = useCallback((offer) => {
    setEditing(offer);
    setForm(
      offer
        ? {
            title: offer.title,
            description: offer.description || "",
            discount_percent: String(offer.discount_percent ?? 0),
            valid_until: toDateInput(offer.valid_until),
            is_active: offer.is_active,
          }
        : emptyOffer(),
    );
    setFormError("");
    setEditorOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get("new") === "1" && selectedId) {
      openEditor(null);
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, selectedId, openEditor, setSearchParams]);

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");

    const expiry = new Date(`${form.valid_until}T23:59:59`);
    if (Number.isNaN(expiry.getTime())) {
      setFormError("Choose a valid expiry date.");
      return;
    }
    if (expiry <= new Date()) {
      setFormError("The offer must expire in the future.");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        discount_percent: Number(form.discount_percent) || 0,
        valid_until: expiry.toISOString(),
        is_active: form.is_active,
      };

      if (editing) await offerApi.update(editing._id, payload);
      else await offerApi.create(selectedId, payload);

      toast.success(editing ? "Offer updated." : "Offer published to the student feed.");
      setEditorOpen(false);
      await loadOffers();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (offer) => {
    try {
      await offerApi.update(offer._id, { is_active: !offer.is_active });
      toast.success(offer.is_active ? "Offer paused." : "Offer is live again.");
      await loadOffers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async (offer) => {
    const ok = await confirm({
      title: `Delete "${offer.title}"?`,
      message: "The offer is removed from the student feed permanently.",
      confirmLabel: "Delete offer",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await offerApi.remove(offer._id);
      toast.success("Offer deleted.");
      await loadOffers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const summary = useMemo(() => {
    const live = offers.filter(
      (offer) => offer.is_active && new Date(offer.valid_until).getTime() >= now,
    );
    return {
      live: live.length,
      paused: offers.filter((offer) => !offer.is_active).length,
      expired: offers.filter((offer) => new Date(offer.valid_until).getTime() < now).length,
    };
  }, [offers, now]);

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Offers & discounts" icon={<Tag className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Offers are published under an outlet and appear in the student deals feed."
          icon={<Tag className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offers & discounts"
        subtitle="Live offers appear on the student offers feed and on your public profile."
        icon={<Tag className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> New offer
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Live right now" value={summary.live} icon={<Tag className="h-5 w-5" />} />
        <StatCard label="Paused" value={summary.paused} icon={<Tag className="h-5 w-5" />} tone="slate" />
        <StatCard
          label="Expired"
          value={summary.expired}
          hint="Renew or delete these"
          icon={<Tag className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      {selected && selected.approval_status !== "approved" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          Offers only reach students once <span className="font-semibold">{selected.restaurant_name}</span> is
          approved by a university admin. You can prepare them now.
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={loadOffers} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading offers…" rows={3} />
        </div>
      ) : offers.length === 0 ? (
        <EmptyState
          title="No offers published"
          description="A time-limited discount is the fastest way to move students to a slower outlet."
          icon={<Tag className="h-6 w-6" />}
          action={
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> Create an offer
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((offer) => {
            const expired = new Date(offer.valid_until).getTime() < now;
            return (
              <article key={offer._id} className="card-hover overflow-hidden">
                <div
                  className={`flex items-center justify-between border-b px-5 py-3 ${
                    expired
                      ? "border-slate-200 bg-slate-50"
                      : offer.is_active
                        ? "border-emerald-100 bg-emerald-50"
                        : "border-amber-100 bg-amber-50"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
                    <Percent className="h-4 w-4" />
                    {offer.discount_percent > 0 ? `${offer.discount_percent}% off` : "Special offer"}
                  </span>
                  <span>
                    {expired ? (
                      <span className="badge-neutral">Expired</span>
                    ) : offer.is_active ? (
                      <span className="badge-safe">Live</span>
                    ) : (
                      <span className="badge-warn">Paused</span>
                    )}
                  </span>
                </div>

                <div className="space-y-2.5 p-5">
                  <h3 className="font-semibold text-slate-900">{offer.title}</h3>
                  {offer.description && (
                    <p className="text-sm leading-relaxed text-slate-600">{offer.description}</p>
                  )}
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" /> Valid until {formatDate(offer.valid_until)}
                  </p>

                  <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      className="btn-outline flex-1 py-1.5 text-xs"
                      onClick={() => toggleActive(offer)}
                    >
                      {offer.is_active ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                      onClick={() => openEditor(offer)}
                      aria-label={`Edit ${offer.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="btn-ghost p-2 text-rose-600 hover:bg-rose-50"
                      onClick={() => remove(offer)}
                      aria-label={`Delete ${offer.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit offer" : "Publish a new offer"}
        subtitle={selected?.restaurant_name}
        icon={<Tag className="h-4 w-4" />}
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <Field label="Offer headline" htmlFor="offer-title" required hint="3–100 characters.">
            <Input
              id="offer-title"
              required
              minLength={3}
              maxLength={100}
              placeholder="Buy 1 Get 1 on all biryani"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Discount (%)" htmlFor="offer-discount" hint="0–100. Leave 0 for a non-percentage deal.">
              <Input
                id="offer-discount"
                type="number"
                min="0"
                max="100"
                step="1"
                value={form.discount_percent}
                onChange={(event) =>
                  setForm((current) => ({ ...current, discount_percent: event.target.value }))
                }
              />
            </Field>

            <Field label="Valid until" htmlFor="offer-expiry" required hint="Must be a future date.">
              <Input
                id="offer-expiry"
                type="date"
                required
                min={toDateInput(new Date())}
                value={form.valid_until}
                onChange={(event) =>
                  setForm((current) => ({ ...current, valid_until: event.target.value }))
                }
              />
            </Field>
          </div>

          <Field label="Terms / details" htmlFor="offer-description" hint="Optional, up to 400 characters.">
            <Input
              as="textarea"
              id="offer-description"
              maxLength={400}
              rows={3}
              placeholder="Valid for dine-in orders between 2 PM and 5 PM. One deal per student per day."
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </Field>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              checked={form.is_active}
              onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))}
            />
            <span className="text-sm text-slate-700">Publish immediately (students can see it right away)</span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save changes" : "Publish offer"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}