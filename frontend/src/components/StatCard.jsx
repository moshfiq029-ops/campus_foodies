/** KPI card used across all four dashboards. */
export default function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "emerald",
  onClick,
  active = false,
}) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    sky: "bg-sky-50 text-sky-600 ring-sky-100",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
  };

  const Component = onClick ? "button" : "div";

  return (
    <Component
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`card flex w-full items-start gap-4 p-5 text-left transition ${
        onClick ? "hover:border-emerald-200 hover:shadow-md" : ""
      } ${active ? "ring-2 ring-emerald-500/40" : ""}`}
    >
      {icon && (
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1 ${tones[tone]}`}>
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold leading-tight text-slate-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
    </Component>
  );
}