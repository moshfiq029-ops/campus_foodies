import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgePercent, Clock, MapPin, Tag } from "lucide-react";
import { offerApi } from "../../services/endpoints";
import { formatDate } from "../../utils/format";

const CARD_TONES = [
  "from-amber-500 to-orange-600",
  "from-emerald-500 to-teal-600",
  "from-rose-500 to-pink-600",
  "from-sky-500 to-indigo-600",
  "from-violet-500 to-fuchsia-600",
];

/** "ends today" / "ends tomorrow" / "until 18 Dec". */
function endsLabel(validUntil) {
  const end = new Date(validUntil);
  const today = new Date();
  const days = Math.floor((end.setHours(0, 0, 0, 0) - today.setHours(0, 0, 0, 0)) / 86400000);
  if (days <= 0) return "Ends today";
  if (days === 1) return "Ends tomorrow";
  return `Until ${formatDate(validUntil)}`;
}

/**
 * "Today's Campus Food Offers": live offers from approved outlets
 * (GET /api/offers). Renders nothing while loading, on error or when there
 * are no offers, so the page simply closes the gap.
 */
export default function OffersStrip() {
  const [offers, setOffers] = useState([]);

  useEffect(() => {
    let active = true;
    offerApi
      .live()
      .then((list) => active && setOffers(list || []))
      .catch(() => active && setOffers([]));
    return () => {
      active = false;
    };
  }, []);

  if (offers.length === 0) return null;

  return (
    <section id="offers" className="scroll-mt-16 bg-gradient-to-b from-white to-emerald-50/60">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
              <BadgePercent className="h-6 w-6 text-emerald-600" /> Today&apos;s Campus Food Offers
            </h2>
            <p className="mt-1 text-sm text-slate-500">Live discounts from approved outlets, biggest savings first.</p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            {offers.length} live offer{offers.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="-mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
          {offers.map((offer, index) => (
            <Link
              key={offer._id}
              to={`/restaurants/${offer.restaurant_id._id}`}
              className={`group relative flex w-64 shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-lg transition-transform duration-200 hover:-translate-y-1 ${
                CARD_TONES[index % CARD_TONES.length]
              }`}
            >
              <Tag className="absolute -right-4 -top-4 h-24 w-24 rotate-12 text-white/15" strokeWidth={1.25} />
              <div className="relative">
                {offer.discount_percent > 0 && (
                  <span className="inline-block rounded-lg bg-white/20 px-2 py-0.5 text-2xl font-black tracking-tight ring-1 ring-white/30">
                    {offer.discount_percent}% OFF
                  </span>
                )}
                <p className="mt-3 line-clamp-2 font-semibold leading-snug">{offer.title}</p>
                {offer.description && <p className="mt-1 line-clamp-2 text-xs text-white/80">{offer.description}</p>}
              </div>
              <div className="relative mt-4 space-y-1 border-t border-white/20 pt-3 text-xs">
                <p className="truncate font-semibold">{offer.restaurant_id.restaurant_name}</p>
                <p className="flex items-center justify-between gap-2 text-white/80">
                  <span className="flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 shrink-0" /> {offer.restaurant_id.location_gate}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Clock className="h-3 w-3" /> {endsLabel(offer.valid_until)}
                  </span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
