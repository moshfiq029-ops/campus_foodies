import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Store,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import SafetyBadge, { HygieneMeter } from "../../components/SafetyBadge";
import RatingStars from "../../components/RatingStars";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, FormGrid, Input } from "../../components/ui/Form";
import ImageUploader from "../../components/ui/ImageUploader";
import MapEmbed from "../../components/ui/MapEmbed";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { approvalStatusStyle, GATES } from "../../utils/constants";
import { formatDate } from "../../utils/format";
import { approvalOutcomeMessage, identityChanges, reReviewPrompt } from "../../utils/approval";

const emptyOutlet = {
  restaurant_name: "",
  description: "",
  trade_license: "",
  location_gate: GATES[0],
  address: "",
  contact_phone: "",
  opening_hours: "",
  map_coordinates: "",
};

const APPROVAL_COPY = {
  pending: {
    tone: "border-amber-200 bg-amber-50 text-amber-900",
    title: "Awaiting admin approval",
    body: "Your outlet is not visible to students yet. Menu, offers and photos you add now will go live as soon as an admin approves it.",
  },
  rejected: {
    tone: "border-rose-200 bg-rose-50 text-rose-900",
    title: "Registration rejected",
    body: "An admin rejected this registration. Fix what the note below asks for, then use “Edit & resubmit”: saving sends the outlet back to the approval queue.",
  },
  approved: {
    tone: "border-emerald-200 bg-emerald-50 text-emerald-900",
    title: "Live on campus",
    body: "Students can find this outlet on the discovery page and on the public safety board.",
  },
};

export default function OwnerOutlets() {
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const { restaurants, loading, error, reload } = useOwnedOutlets();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyOutlet);
  const [photo, setPhoto] = useState(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const [locationFor, setLocationFor] = useState(null);
  const [locationForm, setLocationForm] = useState({ map_coordinates: "", location_gate: "" });
  const [locationError, setLocationError] = useState("");
  const [locationBusy, setLocationBusy] = useState(false);

  const openEditor = (outlet) => {
    setEditing(outlet);
    setPhoto(null);
    setFormError("");
    setForm(
      outlet
        ? {
            restaurant_name: outlet.restaurant_name || "",
            description: outlet.description || "",
            trade_license: outlet.trade_license || "",
            location_gate: outlet.location_gate || GATES[0],
            address: outlet.address || "",
            contact_phone: outlet.contact_phone || "",
            opening_hours: outlet.opening_hours || "",
            map_coordinates: outlet.map_coordinates || "",
          }
        : emptyOutlet,
    );
    setEditorOpen(true);
  };

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      openEditor(null);
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openLocation = (outlet) => {
    setLocationFor(outlet);
    setLocationError("");
    setLocationForm({
      map_coordinates: outlet.map_coordinates || "",
      location_gate: outlet.location_gate || GATES[0],
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      const payload = {
        restaurant_name: form.restaurant_name.trim(),
        description: form.description.trim(),
        trade_license: form.trade_license.trim(),
        location_gate: form.location_gate,
        address: form.address.trim(),
        contact_phone: form.contact_phone.trim(),
        opening_hours: form.opening_hours.trim(),
        map_coordinates: form.map_coordinates.trim(),
      };
      if (photo) payload.photo = photo;

      if (editing) {
        const changes = identityChanges(editing, payload);
        if (editing.approval_status === "approved" && changes.length) {
          const ok = await confirm(reReviewPrompt(changes));
          if (!ok) return;
        }
        const updated = await restaurantApi.update(editing._id, payload);
        toast.success(
          approvalOutcomeMessage(editing.approval_status, updated.approval_status, "Outlet details saved."),
        );
      } else {
        await restaurantApi.create(payload);
        toast.success("Outlet submitted. An admin will review it shortly.");
      }
      setEditorOpen(false);
      await reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitLocation = async (event) => {
    event.preventDefault();
    setLocationError("");
    setLocationBusy(true);
    try {
      const changes = identityChanges(locationFor, { location_gate: locationForm.location_gate });
      if (locationFor.approval_status === "approved" && changes.length) {
        const ok = await confirm(reReviewPrompt(changes));
        if (!ok) return;
      }
      const updated = await restaurantApi.updateLocation(locationFor._id, {
        map_coordinates: locationForm.map_coordinates.trim(),
        location_gate: locationForm.location_gate,
      });
      toast.success(
        approvalOutcomeMessage(locationFor.approval_status, updated.approval_status, "Map pin updated."),
      );
      setLocationFor(null);
      await reload();
    } catch (err) {
      setLocationError(err.message);
    } finally {
      setLocationBusy(false);
    }
  };

  const remove = async (outlet) => {
    const ok = await confirm({
      title: `Delete "${outlet.restaurant_name}"?`,
      message:
        "This permanently removes the outlet together with its menu, offers, photos and safety records, and closes its complaints. This cannot be undone.",
      confirmLabel: "Delete outlet",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await restaurantApi.remove(outlet._id);
      toast.success("Outlet deleted.");
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My outlets"
        subtitle="Register an outlet, keep its details accurate and set the map pin students follow."
        icon={<Store className="h-5 w-5" />}
        actions={
          <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
            <Plus className="h-4 w-4" /> Register outlet
          </button>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading your outlets…" rows={3} />
        </div>
      ) : restaurants.length === 0 ? (
        <EmptyState
          title="No outlet registered yet"
          description="Register your restaurant with its trade licence and campus gate. A university admin approves it before it appears to students."
          icon={<Store className="h-6 w-6" />}
          action={
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> Register my outlet
            </button>
          }
        />
      ) : (
        <div className="space-y-5">
          {restaurants.map((outlet) => {
            const copy = APPROVAL_COPY[outlet.approval_status] || APPROVAL_COPY.pending;
            return (
              <article key={outlet._id} className="card overflow-hidden">
                <div className="flex flex-col gap-5 p-5 sm:flex-row">
                  <div className="h-40 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-32 sm:w-48">
                    {outlet.photo_url ? (
                      <img
                        src={assetUrl(outlet.photo_url)}
                        alt={outlet.restaurant_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-slate-400">
                        <Store className="h-8 w-8" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold text-slate-900">
                          {outlet.restaurant_name}
                        </h2>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" /> {outlet.location_gate}
                          </span>
                          {outlet.opening_hours && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" /> {outlet.opening_hours}
                            </span>
                          )}
                          <span>Licence {outlet.trade_license}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={approvalStatusStyle(outlet.approval_status)}>
                          {outlet.approval_status}
                        </span>
                        <SafetyBadge grade={outlet.safety_status} />
                      </div>
                    </div>

                    {outlet.description && (
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{outlet.description}</p>
                    )}

                    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div className="col-span-2">
                        <HygieneMeter score={outlet.hygiene_score} />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          Rating
                        </p>
                        <div className="mt-1.5">
                          <RatingStars value={outlet.rating_average} count={outlet.rating_count} size="xs" />
                        </div>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          Complaints
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {outlet.complaint_count ?? 0} filed
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          Last inspected
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {formatDate(outlet.last_inspected)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        className={`${outlet.approval_status === "rejected" ? "btn-primary" : "btn-outline"} py-1.5 text-xs`}
                        onClick={() => openEditor(outlet)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {outlet.approval_status === "rejected" ? "Edit & resubmit" : "Edit details"}
                      </button>
                      <button type="button" className="btn-outline py-1.5 text-xs" onClick={() => openLocation(outlet)}>
                        <MapPin className="h-3.5 w-3.5" /> Set map pin
                      </button>
                      <button
                        type="button"
                        className="btn-ghost py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                        onClick={() => remove(outlet)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete outlet
                      </button>
                    </div>
                  </div>
                </div>

                <div className={`border-t px-5 py-3.5 text-sm ${copy.tone}`}>
                  <p className="flex items-center gap-2 font-semibold">
                    {outlet.approval_status === "approved" ? (
                      <BadgeCheck className="h-4 w-4" />
                    ) : (
                      <TriangleAlert className="h-4 w-4" />
                    )}
                    {copy.title}
                  </p>
                  <p className="mt-0.5 opacity-90">{copy.body}</p>
                  {outlet.approval_status === "pending" && outlet.resubmitted_at && (
                    <p className="mt-1.5 text-xs opacity-90">
                      Resubmitted {formatDate(outlet.resubmitted_at)}
                      {outlet.resubmission_reason ? ` — ${outlet.resubmission_reason}` : ""}
                    </p>
                  )}
                  {outlet.approval_note && (
                    <p className="mt-1.5 rounded-lg bg-white/60 px-3 py-2 text-xs">
                      <span className="font-semibold">
                        {outlet.approval_status === "pending" && outlet.resubmitted_at
                          ? "Previous admin note:"
                          : "Admin note:"}
                      </span>{" "}
                      {outlet.approval_note}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit outlet details" : "Register a new outlet"}
        icon={<Store className="h-4 w-4" />}
        size="lg"
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <FormGrid>
            <Field label="Outlet name" htmlFor="outlet-name" required hint="3–80 characters.">
              <Input
                id="outlet-name"
                required
                minLength={3}
                maxLength={80}
                placeholder="North Gate Biryani House"
                value={form.restaurant_name}
                onChange={(event) => setForm((c) => ({ ...c, restaurant_name: event.target.value }))}
              />
            </Field>

            <Field label="Trade licence no." htmlFor="outlet-licence" required hint="Up to 80 characters.">
              <Input
                id="outlet-licence"
                required
                maxLength={80}
                placeholder="TRAD/2026/45871"
                value={form.trade_license}
                onChange={(event) => setForm((c) => ({ ...c, trade_license: event.target.value }))}
              />
            </Field>
          </FormGrid>

          <FormGrid>
            <Field label="Campus gate / zone" htmlFor="outlet-gate" required>
              <Input
                as="select"
                id="outlet-gate"
                required
                value={form.location_gate}
                onChange={(event) => setForm((c) => ({ ...c, location_gate: event.target.value }))}
              >
                {GATES.map((gate) => (
                  <option key={gate} value={gate}>
                    {gate}
                  </option>
                ))}
              </Input>
            </Field>

            <Field label="Opening hours" htmlFor="outlet-hours" hint="e.g. 8:00 AM – 10:00 PM">
              <Input
                id="outlet-hours"
                maxLength={80}
                placeholder="8:00 AM – 10:00 PM"
                value={form.opening_hours}
                onChange={(event) => setForm((c) => ({ ...c, opening_hours: event.target.value }))}
              />
            </Field>
          </FormGrid>

          <FormGrid>
            <Field label="Contact phone" htmlFor="outlet-phone">
              <Input
                id="outlet-phone"
                maxLength={30}
                placeholder="01XXXXXXXXX"
                value={form.contact_phone}
                onChange={(event) => setForm((c) => ({ ...c, contact_phone: event.target.value }))}
              />
            </Field>

            <Field
              label="Map coordinates"
              htmlFor="outlet-coords"
              hint='Optional "lat,lng" — you can also set this later from the outlet card.'
            >
              <Input
                id="outlet-coords"
                maxLength={60}
                placeholder="23.876895, 90.317569"
                value={form.map_coordinates}
                onChange={(event) => setForm((c) => ({ ...c, map_coordinates: event.target.value }))}
              />
            </Field>
          </FormGrid>

          <Field label="Address" htmlFor="outlet-address" hint="Optional, up to 200 characters.">
            <Input
              id="outlet-address"
              maxLength={200}
              placeholder="Shop 12, opposite the North Gate bus stop"
              value={form.address}
              onChange={(event) => setForm((c) => ({ ...c, address: event.target.value }))}
            />
          </Field>

          <Field label="About the outlet" htmlFor="outlet-description" hint="Optional, up to 600 characters.">
            <Input
              as="textarea"
              id="outlet-description"
              maxLength={600}
              rows={3}
              placeholder="Family-run kitchen serving fresh biryani, kacchi and tehari prepared twice daily."
              value={form.description}
              onChange={(event) => setForm((c) => ({ ...c, description: event.target.value }))}
            />
          </Field>

          <ImageUploader
            label="Storefront photo"
            value={photo}
            onChange={setPhoto}
            previewClassName="h-40 w-full"
            hint="JPG, PNG or WebP up to 5 MB. Optional when editing."
          />

          {editing?.approval_status === "rejected" && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              Saving resubmits this outlet: it moves back to the admin approval queue with your corrections.
            </p>
          )}
          {editing?.approval_status === "approved" && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Changing the outlet name, trade licence or gate sends the outlet back for admin re-review, and it is
              hidden from students until it is approved again. Other details save immediately.
            </p>
          )}
          {!editing && (
            <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-800">
              New outlets are submitted with a pending status. A safety score is created automatically and you can
              add your menu, suppliers and offers while you wait for approval.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy
                ? "Saving…"
                : !editing
                  ? "Submit for approval"
                  : editing.approval_status === "rejected"
                    ? "Save & resubmit"
                    : "Save changes"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(locationFor)}
        onClose={() => setLocationFor(null)}
        title="Set the map pin"
        subtitle={locationFor?.restaurant_name}
        icon={<MapPin className="h-4 w-4" />}
      >
        {locationFor && (
          <form onSubmit={submitLocation} className="space-y-4">
            <FormError message={locationError} />

            <MapEmbed
              coordinates={locationForm.map_coordinates || locationFor.map_coordinates}
              gate={locationFor.location_gate}
              address={locationForm.map_coordinates ? "Preview of the entered coordinates" : locationFor.address}
              height="h-52"
            />

            <Field
              label="Coordinates"
              htmlFor="outlet-map-coords"
              required
              hint='Paste "latitude,longitude" copied from Google Maps.'
            >
              <Input
                id="outlet-map-coords"
                required
                maxLength={60}
                placeholder="23.876895, 90.317569"
                value={locationForm.map_coordinates}
                onChange={(event) =>
                  setLocationForm((c) => ({ ...c, map_coordinates: event.target.value }))
                }
              />
            </Field>

            <Field label="Campus gate / zone" htmlFor="outlet-map-gate">
              <Input
                as="select"
                id="outlet-map-gate"
                value={locationForm.location_gate}
                onChange={(event) => setLocationForm((c) => ({ ...c, location_gate: event.target.value }))}
              >
                {GATES.map((gate) => (
                  <option key={gate} value={gate}>
                    {gate}
                  </option>
                ))}
              </Input>
            </Field>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-outline" onClick={() => setLocationFor(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={locationBusy}>
                {locationBusy ? "Saving…" : "Save map pin"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}