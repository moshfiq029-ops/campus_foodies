import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, MapPin, Percent, Tag, UtensilsCrossed } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import SafetyBadge from "../../components/SafetyBadge";
import RatingStars from "../../components/RatingStars";
import { EmptyState, ErrorState, CardSkeletonGrid } from "../../components/States";
import { offerApi } from "../../services/endpoints";
import { formatDate } from "../../utils/format";

export default function StudentOffers() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gate, setGate] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    offerApi
      .live()
      .then(setOffers)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const gates = useMemo(
    () => [...new Set(offers.map((offer) => offer.restaurant_id?.location_gate).filter(Boolean))].sort(),
    [offers],
  );

  const visible = gate
    ? offers.filter((offer) => offer.restaurant_id?.location_gate === gate)
    : offers;

  const biggest = offers.reduce(
    (max, offer) => (offer.discount_percent > max ? offer.discount_percent : max),
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live offers"
        subtitle="Active discounts published by approved outlets, sorted by biggest saving."
        icon={<Tag className="h-5 w-5" />}
        actions={
          <select className="input w-auto min-w-[10rem]" value={gate} onChange={(e) => setGate(e.target.value)}>
            <option value="">All gates</option>
            {gates.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Live offers" value={offers.length} icon={<Tag className="h-5 w-5" />} />
        <StatCard
          label="Biggest discount"
          value={biggest ? `${biggest}%` : "—"}
          icon={<Percent className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Participating outlets"
          value={new Set(offers.map((o) => o.restaurant_id?._id)).size}
          icon={<UtensilsCrossed className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <CardSkeletonGrid count={3} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={offers.length === 0 ? "No live offers right now" : "No offers at this gate"}
          description={
            offers.length === 0
              ? "Restaurant partners publish discounts here. Check back later or browse the full outlet list."
              : "Try a different gate filter to see other offers."
          }
          icon={<Tag className="h-6 w-6" />}
          action={
            <Link to="/student" className="btn-primary">
              Browse outlets
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((offer) => (
            <article key={offer._id} className="card-hover overflow-hidden">
              <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50 px-5 py-3">
                <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                  <Percent className="h-4 w-4" />
                  {offer.discount_percent > 0 ? `${offer.discount_percent}% off` : "Special offer"}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <CalendarClock className="h-3.5 w-3.5" /> until {formatDate(offer.valid_until)}
                </span>
              </div>

              <div className="space-y-2.5 p-5">
                <h3 className="font-semibold text-slate-900">{offer.title}</h3>
                {offer.description && (
                  <p className="text-sm leading-relaxed text-slate-600">{offer.description}</p>
                )}

                <Link
                  to={`/restaurants/${offer.restaurant_id?._id}`}
                  className="block rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {offer.restaurant_id?.restaurant_name}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" /> {offer.restaurant_id?.location_gate}
                      </p>
                    </div>
                    <SafetyBadge grade={offer.restaurant_id?.safety_status} />
                  </div>
                  <div className="mt-2">
                    <RatingStars
                      value={offer.restaurant_id?.rating_average}
                      showValue={false}
                      size="xs"
                    />
                  </div>
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}