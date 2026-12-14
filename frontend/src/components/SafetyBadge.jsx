import { ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import { gradeStyle } from "../utils/constants";

const ICONS = {
  "Grade A: Safe": ShieldCheck,
  "Under Observation": ShieldAlert,
  Suspended: ShieldX,
};

/** Safety grade pill used on cards, tables and profile headers. */
export default function SafetyBadge({ grade, score, showScore = false, size = "sm" }) {
  const style = gradeStyle(grade);
  const Icon = ICONS[grade] || ShieldAlert;
  const sizing = size === "lg" ? "px-3 py-1.5 text-sm" : "px-2.5 py-1 text-xs";

  return (
    <span className={`${style.badge} ${sizing}`} title={grade}>
      <Icon className={size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"} />
      {grade}
      {showScore && score !== undefined && score !== null && (
        <span className="ml-1 font-bold">{score}/100</span>
      )}
    </span>
  );
}

/** Compact hygiene score meter. */
export function HygieneMeter({ score = 0, className = "" }) {
  const value = Math.max(0, Math.min(100, Number(score) || 0));
  const tone = value >= 80 ? "bg-emerald-500" : value >= 60 ? "bg-amber-500" : "bg-rose-500";

  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500">
        <span>Hygiene score</span>
        <span className="font-bold text-slate-700">{value}/100</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}