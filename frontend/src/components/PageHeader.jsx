/** Consistent page heading with optional actions on the right. */
export default function PageHeader({ title, subtitle, actions, icon, breadcrumb }) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-emerald-400">
            {icon}
          </span>
        )}
        <div>
          {breadcrumb && <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{breadcrumb}</p>}
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 max-w-3xl text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}