import { Store } from "lucide-react";

/**
 * Outlet picker shown on every owner sub-page. Owners can run more than one
 * outlet on campus, so every management screen is scoped to a single one.
 */
export default function OutletSelect({ restaurants, value, onChange, className = "" }) {
  if (restaurants.length <= 1) {
    const only = restaurants[0];
    if (!only) return null;
    return (
      <div className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 ${className}`}>
        <Store className="h-4 w-4 shrink-0 text-slate-400" />
        <span className="text-sm font-medium text-slate-700">{only.restaurant_name}</span>
        <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
          {only.location_gate}
        </span>
      </div>
    );
  }

  return (
    <label className={`flex items-center gap-2 ${className}`}>
      <Store className="h-4 w-4 shrink-0 text-slate-400" />
      <span className="sr-only">Select outlet</span>
      <select className="input w-auto min-w-[14rem]" value={value} onChange={(event) => onChange(event.target.value)}>
        {restaurants.map((restaurant) => (
          <option key={restaurant._id} value={restaurant._id}>
            {restaurant.restaurant_name} — {restaurant.location_gate}
          </option>
        ))}
      </select>
    </label>
  );
}
