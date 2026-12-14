import { memo } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { mapEmbedUrl, mapLinkUrl } from "../../utils/format";

/** Google Maps embed with a fallback link, used on profiles and owner settings. */
function MapEmbed({ coordinates, gate, address, height = "h-64" }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className={`relative w-full ${height}`}>
        <iframe
          title={`Map for ${gate || "campus outlet"}`}
          src={mapEmbedUrl(coordinates)}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">{gate || "Campus location"}</p>
            {address && <p className="truncate text-xs text-slate-500">{address}</p>}
          </div>
        </div>
        <a
          href={mapLinkUrl(coordinates)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
        >
          Open in Maps <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

export default memo(MapEmbed);