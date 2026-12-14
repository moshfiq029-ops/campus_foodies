import { Star } from "lucide-react";

/** Read-only star rating with an optional numeric value. */
export default function RatingStars({ value = 0, count, size = "sm", showValue = true }) {
  const rounded = Math.round(Number(value) * 2) / 2;
  const dimension = size === "lg" ? "h-5 w-5" : size === "xs" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center" aria-label={`Rated ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = rounded >= star;
          const half = !filled && rounded >= star - 0.5;
          return (
            <Star
              key={star}
              className={`${dimension} ${filled || half ? "text-amber-400" : "text-slate-300"}`}
              fill={filled ? "currentColor" : half ? "url(#half)" : "none"}
              strokeWidth={1.75}
            />
          );
        })}
        <svg width="0" height="0" className="absolute">
          <defs>
            <linearGradient id="half">
              <stop offset="50%" stopColor="currentColor" />
              <stop offset="50%" stopColor="transparent" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      {showValue && (
        <span className="text-xs font-semibold text-slate-600">
          {Number(value || 0).toFixed(1)}
          {count !== undefined && <span className="font-normal text-slate-400"> ({count})</span>}
        </span>
      )}
    </div>
  );
}

/** Interactive star picker for the review form. */
export function RatingInput({ value, onChange, disabled = false }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={disabled}
          onClick={() => onChange(star)}
          className="rounded-md p-0.5 transition hover:scale-110 disabled:cursor-not-allowed disabled:hover:scale-100"
          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
        >
          <Star
            className={`h-7 w-7 ${star <= value ? "text-amber-400" : "text-slate-300"}`}
            fill={star <= value ? "currentColor" : "none"}
            strokeWidth={1.75}
          />
        </button>
      ))}
      <span className="ml-2 text-sm font-semibold text-slate-600">{value ? `${value}/5` : "Select"}</span>
    </div>
  );
}