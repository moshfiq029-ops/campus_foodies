import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Beef,
  CakeSlice,
  Coffee,
  Croissant,
  MapPin,
  Pizza,
  Salad,
  Sandwich,
  Search,
  Soup,
  Store,
  X,
} from "lucide-react";
import SafetyBadge from "../SafetyBadge";
import RatingStars from "../RatingStars";
import { CardSkeletonGrid, ErrorState } from "../States";
import { restaurantApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { initials } from "../../utils/format";

const GATE_FILTERS = ["All", "Main Gate", "Gate 2", "Gate 3", "North Gate"];
const GRADE_FILTERS = ["All", "Grade A: Safe", "Under Observation"];

/* Curated warm palettes for outlets without a photo; picked per outlet so the grid stays varied. */
const PALETTES = [
  "from-amber-400 via-orange-500 to-rose-500",
  "from-emerald-400 via-teal-500 to-cyan-600",
  "from-rose-400 via-pink-500 to-fuchsia-600",
  "from-lime-400 via-emerald-500 to-teal-600",
  "from-orange-400 via-amber-500 to-yellow-500",
  "from-sky-400 via-indigo-500 to-violet-600",
];
const FOOD_ICONS = [Pizza, Soup, Coffee, Sandwich, CakeSlice, Salad, Beef, Croissant];

const hashOf = (text = "") => [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);

/** Decorative banner for an outlet with no cover or thumbnail yet. */
export function FoodFallbackBanner({ name }) {
  const hash = hashOf(name);
  const palette = PALETTES[hash % PALETTES.length];
  // A stable, outlet-specific trio of food icons scattered behind the initials.
  const icons = [0, 3, 5].map((offset) => FOOD_ICONS[(hash + offset) % FOOD_ICONS.length]);
  const [First, Second, Third] = icons;

  return (
    <div className={`relative h-full w-full overflow-hidden bg-gradient-to-br ${palette}`} aria-hidden="true">
      <div
        className="absolute inset-0 opacity-20"
        style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1.5px)", backgroundSize: "18px 18px" }}
      />
      <First className="absolute -left-3 top-3 h-20 w-20 -rotate-12 text-white/25" strokeWidth={1.25} />
      <Second className="absolute right-4 top-2 h-14 w-14 rotate-12 text-white/30" strokeWidth={1.25} />
      <Third className="absolute -bottom-4 right-16 h-24 w-24 rotate-6 text-white/20" strokeWidth={1.25} />
      <div className="absolute inset-0 grid place-items-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/20 text-lg font-bold text-white shadow-lg ring-1 ring-white/40 backdrop-blur-sm">
          {initials(name) || <Store className="h-6 w-6" />}
        </span>
      </div>
    </div>
  );
}

function FilterPills({ label, options, value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      {options.map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={active}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
              active
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Public outlet directory. GET /restaurants returns approved outlets only to
 * visitors; search and filters then run in the browser so they feel instant.
 */
export default function OutletDirectory() {
  const [outlets, setOutlets] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [gate, setGate] = useState("All");
  const [grade, setGrade] = useState("All");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    restaurantApi
      .list({ sort: "rating", limit: 100 })
      .then((result) => active && setOutlets(result.restaurants || []))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [attempt]);

  // With the public safety board off the API omits grades, so grade filters would be meaningless.
  const gradesVisible = (outlets || []).some((item) => item.safety_status);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (outlets || []).filter((outlet) => {
      if (gate !== "All" && outlet.location_gate !== gate) return false;
      if (gradesVisible && grade !== "All" && outlet.safety_status !== grade) return false;
      if (!term) return true;
      return [outlet.restaurant_name, outlet.location_gate, outlet.address, outlet.description]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term));
    });
  }, [outlets, search, gate, grade, gradesVisible]);

  const filtersActive = search.trim() || gate !== "All" || grade !== "All";
  const resetFilters = () => {
    setSearch("");
    setGate("All");
    setGrade("All");
  };

  return (
    <section id="outlets" className="scroll-mt-16 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Approved campus outlets</h2>
          <p className="mt-1 text-sm text-slate-500">
            Every outlet here passed an admin licence check. Ranked by student rating; open any card for its menu,
            reviews and inspection record.
          </p>
        </div>
        {outlets && (
          <p className="text-xs font-medium text-slate-500" aria-live="polite">
            Showing {visible.length} of {outlets.length}
          </p>
        )}
      </div>

      {/* Live search + filter pills */}
      <div className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search outlets, gates or areas…"
            aria-label="Search outlets"
            className="input bg-white pl-10"
          />
        </div>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <FilterPills label="Gate" options={GATE_FILTERS} value={gate} onChange={setGate} />
          {gradesVisible && <FilterPills label="Safety" options={GRADE_FILTERS} value={grade} onChange={setGrade} />}
        </div>
      </div>

      <div className="mt-6">
        {error ? (
          <ErrorState message={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />
        ) : !outlets ? (
          <CardSkeletonGrid count={6} />
        ) : outlets.length === 0 ? (
          <div className="card px-6 py-12 text-center text-sm text-slate-500">
            No approved outlets yet. Administrators approve new restaurants before they appear here.
          </div>
        ) : visible.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center text-sm text-slate-500">
            No outlet matches these filters.
            <button type="button" onClick={resetFilters} className="btn-outline py-1.5 text-xs">
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((outlet) => {
              const image = outlet.cover_photo_url || outlet.profile_photo_url || outlet.photo_url;
              return (
                <Link
                  key={outlet._id}
                  to={`/restaurants/${outlet._id}`}
                  className="card-hover group overflow-hidden"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-slate-100">
                    {image ? (
                      <img
                        src={assetUrl(image)}
                        alt={outlet.restaurant_name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        style={{
                          objectPosition: (outlet.cover_photo_url && outlet.cover_position) || "50% 50%",
                        }}
                      />
                    ) : (
                      <div className="h-full w-full transition-transform duration-500 group-hover:scale-105">
                        <FoodFallbackBanner name={outlet.restaurant_name} />
                      </div>
                    )}
                    {outlet.safety_status && (
                      <span className="absolute left-3 top-3">
                        <SafetyBadge grade={outlet.safety_status} />
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate font-semibold text-slate-900 group-hover:text-emerald-700">
                        {outlet.restaurant_name}
                      </h3>
                      {outlet.hygiene_score !== undefined && (
                        <span className="shrink-0 text-xs font-bold text-slate-500">{outlet.hygiene_score}/100</span>
                      )}
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5" /> {outlet.location_gate}
                    </p>
                    <RatingStars value={outlet.rating_average} count={outlet.rating_count} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {filtersActive && visible.length > 0 && (
        <div className="mt-4 text-center">
          <button type="button" onClick={resetFilters} className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
            Clear filters
          </button>
        </div>
      )}
      </div>
    </section>
  );
}
