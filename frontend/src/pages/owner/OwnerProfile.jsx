import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AtSign,
  Check,
  Clock,
  Move,
  Eye,
  ImagePlus,
  MapPin,
  Pencil,
  Phone,
  Save,
  Store,
  Trash2,
  X,
  Image as ImageIcon,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import CoverPhoto, { DEFAULT_COVER_POSITION, formatPosition, parsePosition } from "../../components/CoverPhoto";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, FormGrid, Input } from "../../components/ui/Form";
import OutletSelect from "../../components/ui/OutletSelect";
import MapEmbed from "../../components/ui/MapEmbed";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { initials } from "../../utils/format";
import { GATES } from "../../utils/constants";
import { approvalOutcomeMessage, identityChanges, reReviewPrompt } from "../../utils/approval";

const emptyForm = {
  restaurant_name: "",
  description: "",
  address: "",
  contact_phone: "",
  opening_hours: "",
  location_gate: "",
  map_coordinates: "",
};

export default function OwnerProfile() {
  const toast = useToast();
  const confirm = useConfirm();
  const {
    restaurants,
    selected,
    selectedId,
    setSelectedId,
    loading: outletsLoading,
    error: outletError,
    reload,
  } = useOwnedOutlets();

  const [busySlot, setBusySlot] = useState("");
  // Reposition mode is tied to one outlet, so switching outlets simply ends it.
  const [adjustingFor, setAdjustingFor] = useState(null);
  const [draftPosition, setDraftPosition] = useState(DEFAULT_COVER_POSITION);
  const [axes, setAxes] = useState({ x: false, y: true });
  const [savingPosition, setSavingPosition] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  useEffect(() => {
    if (!selected) return;
    setForm({
      restaurant_name: selected.restaurant_name || "",
      description: selected.description || "",
      address: selected.address || "",
      contact_phone: selected.contact_phone || "",
      opening_hours: selected.opening_hours || "",
      location_gate: selected.location_gate || "",
      map_coordinates: selected.map_coordinates || "",
    });
  }, [selected]);

  const uploadSlot = useCallback(
    async (slot, file) => {
      setBusySlot(slot);
      try {
        await restaurantApi.updateMedia(selectedId, slot, { file });
        toast.success(slot === "cover" ? "Cover photo updated." : "Profile picture updated.");
        await reload();
      } catch (err) {
        toast.error(err.message);
      } finally {
        setBusySlot("");
      }
    },
    [selectedId, reload, toast],
  );

  const startReposition = () => {
    setDraftPosition(selected?.cover_position || DEFAULT_COVER_POSITION);
    setAdjustingFor(selectedId);
  };

  const cancelReposition = () => setAdjustingFor(null);

  const savePosition = async () => {
    setSavingPosition(true);
    try {
      await restaurantApi.updateCoverPosition(selectedId, draftPosition);
      await reload();
      setAdjustingFor(null);
      toast.success("Cover position saved. Students now see this framing.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPosition(false);
    }
  };

  const nudgeAxis = (axis) => (event) => {
    const [x, y] = parsePosition(draftPosition);
    const value = Number(event.target.value);
    setDraftPosition(formatPosition(axis === "x" ? [value, y] : [x, value]));
  };

  const removeSlot = async (slot) => {
    const ok = await confirm({
      title: slot === "cover" ? "Remove cover photo?" : "Remove profile picture?",
      message: "The image file is deleted from the server and the default placeholder is shown.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    setBusySlot(slot);
    try {
      await restaurantApi.updateMedia(selectedId, slot, { remove: true });
      toast.success(slot === "cover" ? "Cover photo removed." : "Profile picture removed.");
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusySlot("");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const changes = identityChanges(selected, form);
      if (selected?.approval_status === "approved" && changes.length) {
        const ok = await confirm(reReviewPrompt(changes));
        if (!ok) return;
      }
      const updated = await restaurantApi.update(selectedId, form);
      toast.success(
        approvalOutcomeMessage(selected?.approval_status, updated.approval_status, "Restaurant profile saved."),
      );
      setEditOpen(false);
      await reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const locationChanged = useMemo(
    () =>
      Boolean(selected) &&
      (form.location_gate !== (selected.location_gate || "") ||
        form.map_coordinates !== (selected.map_coordinates || "")),
    [form.location_gate, form.map_coordinates, selected],
  );

  const saveLocation = async () => {
    setFormError("");
    setSaving(true);
    try {
      const changes = identityChanges(selected, { location_gate: form.location_gate });
      if (selected?.approval_status === "approved" && changes.length) {
        const ok = await confirm(reReviewPrompt(changes));
        if (!ok) return;
      }
      const updated = await restaurantApi.updateLocation(selectedId, {
        location_gate: form.location_gate,
        map_coordinates: form.map_coordinates,
        address: form.address,
      });
      toast.success(
        approvalOutcomeMessage(selected?.approval_status, updated.approval_status, "Map location updated."),
      );
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Restaurant profile" icon={<Store className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Your public profile is built from an approved outlet registration."
          icon={<Store className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  if (outletsLoading || !selected) {
    return (
      <div className="card">
        <LoadingState label="Loading your profile…" rows={4} />
      </div>
    );
  }

  const cover = selected.cover_photo_url;
  const adjusting = Boolean(cover) && adjustingFor === selectedId;
  const [draftX, draftY] = parsePosition(draftPosition);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restaurant profile"
        subtitle="This is what students see. Keep your photos, description and hours up to date."
        icon={<Store className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <Link
              to={`/restaurants/${selectedId}`}
              className="btn-outline"
              title="Open the public profile"
            >
              <Eye className="h-4 w-4" /> View public page
            </Link>
            <button type="button" className="btn-primary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" /> Edit details
            </button>
          </>
        }
      />

      {/* Cover + avatar, mirroring the public Facebook-style header */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <CoverPhoto
          src={cover}
          alt="Cover"
          position={adjusting ? draftPosition : selected.cover_position}
          adjusting={adjusting}
          onPositionChange={setDraftPosition}
          onAxesChange={setAxes}
        >
          {!cover && (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
              <ImageIcon className="h-10 w-10" />
            </div>
          )}

          {adjusting ? (
            <>
              <div className="absolute right-3 top-3 flex gap-2">
                <button
                  type="button"
                  className="btn-outline bg-white/90 py-1.5 backdrop-blur"
                  onClick={cancelReposition}
                  disabled={savingPosition}
                >
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary py-1.5"
                  onClick={savePosition}
                  disabled={savingPosition}
                >
                  <Check className="h-3.5 w-3.5" /> {savingPosition ? "Saving…" : "Save position"}
                </button>
              </div>

              <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5 rounded-xl bg-slate-900/70 px-3 py-2 text-white backdrop-blur sm:inset-x-auto sm:right-3 sm:w-72">
                {axes.y && (
                  <label className="flex items-center gap-2 text-[11px] font-medium">
                    <span className="w-14 shrink-0">Up / down</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={0.5}
                      value={draftY}
                      onChange={nudgeAxis("y")}
                      className="w-full accent-emerald-400"
                      aria-label="Vertical cover position"
                    />
                  </label>
                )}
                {axes.x && (
                  <label className="flex items-center gap-2 text-[11px] font-medium">
                    <span className="w-14 shrink-0">Left / right</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={0.5}
                      value={draftX}
                      onChange={nudgeAxis("x")}
                      className="w-full accent-emerald-400"
                      aria-label="Horizontal cover position"
                    />
                  </label>
                )}
                {!axes.x && !axes.y && (
                  <p className="text-[11px]">This photo already fits the cover exactly, so there is nothing to move.</p>
                )}
              </div>
            </>
          ) : (
          <div className="absolute right-3 top-3 flex gap-2">
            <label
              className={`btn-outline cursor-pointer bg-white/90 py-1.5 backdrop-blur ${
                busySlot === "cover" ? "opacity-60" : ""
              }`}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {busySlot === "cover" ? "Uploading…" : cover ? "Change cover" : "Add cover"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                disabled={Boolean(busySlot)}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) uploadSlot("cover", file);
                }}
              />
            </label>
            {cover && (
              <button
                type="button"
                className="btn-outline bg-white/90 py-1.5 backdrop-blur"
                onClick={startReposition}
                disabled={Boolean(busySlot)}
              >
                <Move className="h-3.5 w-3.5" /> Reposition
              </button>
            )}
            {cover && (
              <button
                type="button"
                className="btn-outline bg-white/90 py-1.5 backdrop-blur"
                onClick={() => removeSlot("cover")}
                disabled={Boolean(busySlot)}
                aria-label="Remove cover photo"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          )}
        </CoverPhoto>

        <div className="px-4 pb-5 sm:px-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-4">
              <div className="relative">
                <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-900 text-2xl font-bold text-emerald-400 ring-4 ring-white sm:h-28 sm:w-28">
                  {selected.profile_photo_url ? (
                    <img
                      src={assetUrl(selected.profile_photo_url)}
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials(selected.restaurant_name) || <Store className="h-8 w-8" />
                  )}
                </span>
                <label
                  className="absolute -bottom-1 -right-1 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-slate-900 text-white ring-2 ring-white transition hover:bg-emerald-600"
                  title={selected.profile_photo_url ? "Change profile picture" : "Add profile picture"}
                >
                  <ImagePlus className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={Boolean(busySlot)}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) uploadSlot("profile", file);
                    }}
                  />
                </label>
              </div>

              <div className="min-w-0 pb-1">
                <h2 className="truncate text-xl font-bold tracking-tight text-slate-900">
                  {selected.restaurant_name}
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {selected.location_gate}
                  </span>
                  {selected.opening_hours && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {selected.opening_hours}
                    </span>
                  )}
                  {selected.contact_phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" /> {selected.contact_phone}
                    </span>
                  )}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={
                      selected.approval_status === "approved" ? "badge-safe" : "badge-warn"
                    }
                  >
                    {selected.approval_status}
                  </span>
                  <span className="badge-neutral">{selected.safety_status}</span>
                  <span className="badge-neutral">{selected.view_count ?? 0} views</span>
                </div>
              </div>
            </div>

            {selected.profile_photo_url && (
              <button
                type="button"
                className="btn-outline py-1.5 text-xs"
                onClick={() => removeSlot("profile")}
                disabled={Boolean(busySlot)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove picture
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-800">Description</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {selected.description || "No description yet. Add one so students know what you serve."}
            </p>
          </div>

          <div className="card overflow-hidden">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-800">Profile details</h3>
              <button type="button" className="btn-ghost py-1 text-xs" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
            </header>
            <dl className="divide-y divide-slate-100">
              {[
                { label: "Name", value: selected.restaurant_name, icon: Store },
                { label: "Gate / area", value: selected.location_gate, icon: MapPin },
                { label: "Address", value: selected.address || "—", icon: MapPin },
                { label: "Opening hours", value: selected.opening_hours || "—", icon: Clock },
                { label: "Contact", value: selected.contact_phone || "—", icon: Phone },
                { label: "Trade licence", value: selected.trade_license || "—", icon: AtSign },
              ].map((row) => (
                <div key={row.label} className="flex items-start gap-3 px-5 py-3">
                  <row.icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <dt className="w-32 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {row.label}
                  </dt>
                  <dd className="min-w-0 flex-1 text-sm text-slate-700">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card overflow-hidden">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-800">Map location</h3>
              <button
                type="button"
                className="btn-ghost py-1 text-xs"
                onClick={saveLocation}
                disabled={saving || !locationChanged}
              >
                <Save className="h-3.5 w-3.5" /> Save
              </button>
            </header>
            <div className="space-y-3 p-5">
              <Field label="Gate / area" htmlFor="loc-gate">
                <Input as="select" id="loc-gate" value={form.location_gate} onChange={set("location_gate")}>
                  {[...new Set([form.location_gate, ...GATES].filter(Boolean))].map((gate) => (
                    <option key={gate} value={gate}>
                      {gate}
                    </option>
                  ))}
                </Input>
              </Field>
              <Field
                label="Coordinates"
                htmlFor="loc-coords"
                hint="Latitude, longitude — e.g. 23.876895, 90.317569"
              >
                <Input
                  id="loc-coords"
                  value={form.map_coordinates}
                  onChange={set("map_coordinates")}
                  placeholder="23.876895, 90.317569"
                />
              </Field>
            </div>
            <MapEmbed
              coordinates={form.map_coordinates || selected.map_coordinates}
              gate={form.location_gate || selected.location_gate}
              address={form.address || selected.address}
              height="h-52"
            />
          </div>

          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-800">Reach</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-slate-400" /> Profile views
                </span>
                <strong className="text-slate-800">{selected.view_count ?? 0}</strong>
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Pencil className="h-4 w-4 text-slate-400" /> Reviews
                </span>
                <strong className="text-slate-800">{selected.rating_count ?? 0}</strong>
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-slate-400" /> Complaints
                </span>
                <strong className="text-slate-800">{selected.complaint_count ?? 0}</strong>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit restaurant details"
        subtitle={selected.restaurant_name}
        icon={<Pencil className="h-4 w-4" />}
        size="lg"
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <FormGrid>
            <Field label="Restaurant name" htmlFor="edit-name" required>
              <Input
                id="edit-name"
                required
                minLength={3}
                maxLength={80}
                value={form.restaurant_name}
                onChange={set("restaurant_name")}
              />
            </Field>
            <Field label="Gate / area" htmlFor="edit-gate" required>
              <Input as="select" id="edit-gate" value={form.location_gate} onChange={set("location_gate")}>
                {[...new Set([form.location_gate, ...GATES].filter(Boolean))].map((gate) => (
                  <option key={gate} value={gate}>
                    {gate}
                  </option>
                ))}
              </Input>
            </Field>
          </FormGrid>

          <Field label="Description" htmlFor="edit-desc" hint="Up to 600 characters.">
            <Input
              as="textarea"
              id="edit-desc"
              maxLength={600}
              rows={4}
              placeholder="What do you serve? Any signature dish?"
              value={form.description}
              onChange={set("description")}
            />
          </Field>

          <FormGrid>
            <Field label="Opening hours" htmlFor="edit-hours" hint="e.g. 8:00 AM – 10:00 PM">
              <Input
                id="edit-hours"
                maxLength={80}
                value={form.opening_hours}
                onChange={set("opening_hours")}
              />
            </Field>
            <Field label="Contact phone" htmlFor="edit-phone">
              <Input
                id="edit-phone"
                maxLength={30}
                value={form.contact_phone}
                onChange={set("contact_phone")}
              />
            </Field>
          </FormGrid>

          <Field label="Address" htmlFor="edit-address" hint="Building, floor or landmark.">
            <Input id="edit-address" maxLength={200} value={form.address} onChange={set("address")} />
          </Field>

          <Field
            label="Map coordinates"
            htmlFor="edit-coords"
            hint="Latitude, longitude. Used by the map on your public profile."
          >
            <Input
              id="edit-coords"
              maxLength={60}
              value={form.map_coordinates}
              onChange={set("map_coordinates")}
              placeholder="23.876895, 90.317569"
            />
          </Field>

          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            Name and licence changes are visible immediately. Approval status is controlled by the
            university admin and cannot be changed here.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}