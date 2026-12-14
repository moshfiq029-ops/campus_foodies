import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BadgeCheck, Pencil, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import ImageUploader from "../../components/ui/ImageUploader";
import OutletSelect from "../../components/ui/OutletSelect";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { menuApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { FOOD_CATEGORIES } from "../../utils/constants";
import { formatMoney } from "../../utils/format";

const emptyItem = {
  food_name: "",
  description: "",
  category: FOOD_CATEGORIES[0],
  price: "",
  is_available: true,
  photo: null,
};

export default function OwnerMenu() {
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const { restaurants, selected, selectedId, setSelectedId, loading: outletsLoading, error: outletError, reload } =
    useOwnedOutlets();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyItem);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadMenu = useCallback(async () => {
    if (!selectedId) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await menuApi.list(selectedId, category ? { category } : undefined);
      setItems(result.menu || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId, category]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const openEditor = useCallback((item) => {
    setEditing(item);
    setForm(
      item
        ? {
            food_name: item.food_name,
            description: item.description || "",
            category: item.category,
            price: String(item.price),
            is_available: item.is_available,
            photo: null,
          }
        : emptyItem,
    );
    setFormError("");
    setEditorOpen(true);
  }, []);

  // Deep link from the navbar quick action: /owner/menu?new=1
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
    setBusy(true);
    try {
      const payload = {
        food_name: form.food_name.trim(),
        description: form.description.trim(),
        category: form.category,
        price: Number(form.price),
        is_available: form.is_available,
      };
      if (form.photo) payload.photo = form.photo;

      if (editing) await menuApi.update(editing._id, payload);
      else await menuApi.create(selectedId, payload);

      toast.success(editing ? "Menu item updated." : "Menu item added.");
      setEditorOpen(false);
      await loadMenu();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleAvailability = async (item) => {
    try {
      await menuApi.update(item._id, { is_available: !item.is_available });
      toast.success(item.is_available ? "Item hidden from students." : "Item is now available.");
      await loadMenu();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async (item) => {
    const ok = await confirm({
      title: `Delete "${item.food_name}"?`,
      message: "The item and its photo are removed from your menu permanently.",
      confirmLabel: "Delete item",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await menuApi.remove(item._id);
      toast.success("Menu item deleted.");
      await loadMenu();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category).push(item);
    });
    return [...map.entries()];
  }, [items]);

  const unavailable = items.filter((item) => !item.is_available).length;

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Menu management" icon={<UtensilsCrossed className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="A menu belongs to an outlet. Create your outlet, then add the dishes you sell."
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu management"
        subtitle="Students only see items marked as available. Photos make the biggest difference to orders."
        icon={<UtensilsCrossed className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> Add item
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Menu items" value={items.length} icon={<UtensilsCrossed className="h-5 w-5" />} />
        <StatCard
          label="Available now"
          value={items.length - unavailable}
          icon={<BadgeCheck className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard label="Hidden" value={unavailable} icon={<BadgeCheck className="h-5 w-5" />} tone="slate" />
      </div>

      {selected && selected.approval_status !== "approved" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <span className="font-semibold">{selected.restaurant_name}</span> is{" "}
          {selected.approval_status === "pending" ? "still awaiting admin approval" : "not approved"}. You can
          prepare the menu now — it becomes visible to students the moment the outlet is approved.
        </div>
      )}

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <span className="text-sm font-medium text-slate-600">Filter by section</span>
        <select
          className="input w-auto min-w-[12rem]"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">All sections</option>
          {FOOD_CATEGORIES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <OutletSelect
          restaurants={restaurants}
          value={selectedId}
          onChange={setSelectedId}
          className="sm:hidden"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadMenu} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading your menu…" rows={4} />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No menu items yet"
          description="Add the dishes students can order. Prices are shown in Bangladeshi taka."
          icon={<UtensilsCrossed className="h-6 w-6" />}
          action={
            <button type="button" className="btn-primary" onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" /> Add your first item
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([section, sectionItems]) => (
            <section key={section} className="card overflow-hidden">
              <header className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-2.5">
                <h2 className="text-sm font-semibold text-slate-700">{section}</h2>
                <span className="text-xs text-slate-500">{sectionItems.length} item(s)</span>
              </header>
              <ul className="divide-y divide-slate-100">
                {sectionItems.map((item) => (
                  <li key={item._id} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {item.photo_url ? (
                        <img
                          src={assetUrl(item.photo_url)}
                          alt={item.food_name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-slate-300">
                          <UtensilsCrossed className="h-6 w-6" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-slate-800">{item.food_name}</p>
                        {!item.is_available && <span className="badge-neutral">Hidden</span>}
                      </div>
                      {item.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{item.description}</p>
                      )}
                      <p className="mt-1 text-sm font-bold text-emerald-700">{formatMoney(item.price)}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        className="btn-outline px-2.5 py-1.5 text-xs"
                        onClick={() => toggleAvailability(item)}
                      >
                        {item.is_available ? "Hide" : "Show"}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                        onClick={() => openEditor(item)}
                        aria-label={`Edit ${item.food_name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost p-2 text-rose-600 hover:bg-rose-50"
                        onClick={() => remove(item)}
                        aria-label={`Delete ${item.food_name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit menu item" : "Add menu item"}
        subtitle={selected?.restaurant_name}
        icon={<UtensilsCrossed className="h-4 w-4" />}
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <Field label="Item name" htmlFor="item-name" required hint="2–80 characters.">
            <Input
              id="item-name"
              required
              minLength={2}
              maxLength={80}
              placeholder="Chicken Biryani"
              value={form.food_name}
              onChange={(event) => setForm((current) => ({ ...current, food_name: event.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Section" htmlFor="item-category" required>
              <Input
                as="select"
                id="item-category"
                value={form.category}
                onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
              >
                {FOOD_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Input>
            </Field>

            <Field label="Price (৳)" htmlFor="item-price" required hint="Whole taka, minimum 1.">
              <Input
                id="item-price"
                type="number"
                min="1"
                max="100000"
                step="1"
                required
                value={form.price}
                onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
              />
            </Field>
          </div>

          <Field label="Description" htmlFor="item-description" hint="Optional, up to 400 characters.">
            <Input
              as="textarea"
              id="item-description"
              maxLength={400}
              rows={3}
              placeholder="Fragrant basmati rice with slow-cooked chicken."
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </Field>

          <ImageUploader
            label="Item photo"
            value={form.photo || editing?.photo_url}
            onChange={(photo) => setForm((current) => ({ ...current, photo }))}
            previewClassName="h-36 w-full"
          />

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              checked={form.is_available}
              onChange={(event) =>
                setForm((current) => ({ ...current, is_available: event.target.checked }))
              }
            />
            <span className="text-sm text-slate-700">Available for students to order</span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save changes" : "Add item"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}