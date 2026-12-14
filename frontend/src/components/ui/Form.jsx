/** Labelled form field wrapper. */
export function Field({ label, hint, error, required, htmlFor, children, className = "" }) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}

/** Text/select/textarea input with the shared styling. */
export function Input({ as = "input", className = "", ...props }) {
  if (as === "textarea") {
    return <textarea className={`input min-h-[6rem] resize-y ${className}`} {...props} />;
  }
  if (as === "select") {
    return <select className={`input ${className}`} {...props} />;
  }
  return <input className={`input ${className}`} {...props} />;
}

/** Two-column responsive form grid. */
export function FormGrid({ children, columns = 2 }) {
  return (
    <div className={`grid grid-cols-1 gap-4 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>{children}</div>
  );
}

/** Inline error summary for a failed submit. */
export function FormError({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
      {message}
    </div>
  );
}