import { Link } from "react-router-dom";

/** Brand wordmark: "Campus" + emerald "Foodies". */
export default function Logo({ to = "/", dark = true, size = "md" }) {
  const textSize = size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <Link to={to} className="flex items-center gap-2.5 select-none">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-400/40">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 8h14l-1.5 12h-11L5 8Z" strokeLinejoin="round" />
          <path d="M9 8a3 3 0 0 1 6 0" strokeLinecap="round" />
        </svg>
      </span>
      <span
        className={`font-bold tracking-tight ${textSize} ${dark ? "text-white" : "text-slate-900"}`}
      >
        Campus <span className={dark ? "text-emerald-400" : "text-emerald-600"}>Foodies</span>
      </span>
    </Link>
  );
}