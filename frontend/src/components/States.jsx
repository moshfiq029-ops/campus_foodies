import { Loader2, PackageOpen } from "lucide-react";

export function Spinner({ className = "h-5 w-5" }) {
  return <Loader2 className={`${className} animate-spin`} />;
}

/** Full-width inline loading row used inside cards and tables. */
export function LoadingState({ label = "Loading…", rows = 3 }) {
  return (
    <div className="space-y-3 p-6" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
        <Spinner className="h-4 w-4" /> {label}
      </p>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-14 w-full" />
      ))}
    </div>
  );
}

/** Skeleton grid for restaurant cards. */
export function CardSkeletonGrid({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card overflow-hidden">
          <div className="skeleton h-40 w-full rounded-none" />
          <div className="space-y-3 p-5">
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-3 w-1/2" />
            <div className="skeleton h-8 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, description, icon, action, compact = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-center ${
        compact ? "px-4 py-8" : "px-6 py-14"
      }`}
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
        {icon || <PackageOpen className="h-6 w-6" />}
      </span>
      <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Non-blocking error banner with optional retry. */
export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
      <p className="text-sm font-medium text-rose-800">{message}</p>
      {onRetry && (
        <button type="button" className="btn-outline mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export default Spinner;