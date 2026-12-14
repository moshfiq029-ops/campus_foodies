import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ClipboardCheck, GraduationCap, Lock, Store, UserShield } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

/*
 * Students and owners can sign themselves up; monitoring officers and admins
 * need the university authority code, so their shortcut goes to sign-in.
 */
const ROLES = [
  {
    key: "student",
    label: "Student",
    icon: GraduationCap,
    tagline: "Eat safely and speak up",
    tone: { active: "border-emerald-500 ring-emerald-500/20 bg-emerald-50/60", icon: "bg-emerald-100 text-emerald-700" },
    abilities: [
      "Browse approved outlets with live hygiene grades",
      "File evidence-based complaints and track each ticket",
      "Rate and review outlets (one honest review each)",
      "Catch today's discounts across campus",
    ],
    to: "/register?role=student",
    action: "register",
  },
  {
    key: "owner",
    label: "Restaurant Owner",
    icon: Store,
    tagline: "Run your outlet's public profile",
    tone: { active: "border-amber-500 ring-amber-500/20 bg-amber-50/60", icon: "bg-amber-100 text-amber-700" },
    abilities: [
      "Facebook-style profile with cover, posts, photos and videos",
      "Manage your menu, prices and availability",
      "Publish time-limited offers students see instantly",
      "Answer reviews and follow inspections of your kitchen",
    ],
    to: "/register?role=owner",
    action: "register",
  },
  {
    key: "monitoring",
    label: "Monitoring Team",
    icon: ClipboardCheck,
    tagline: "Verify, inspect, grade",
    tone: { active: "border-sky-500 ring-sky-500/20 bg-sky-50/60", icon: "bg-sky-100 text-sky-700" },
    abilities: [
      "Triage the grievance queue and verify evidence",
      "Record kitchen and storage inspections out of 50 each",
      "Grades update automatically from every inspection",
      "Audit each outlet's raw-material suppliers",
    ],
    to: "/login?role=monitoring",
    action: "login",
    restricted: true,
  },
  {
    key: "admin",
    label: "System Admin",
    icon: UserShield,
    tagline: "Keep the platform accountable",
    tone: { active: "border-rose-500 ring-rose-500/20 bg-rose-50/60", icon: "bg-rose-100 text-rose-700" },
    abilities: [
      "Approve or reject outlet registrations and licences",
      "Manage accounts, roles and suspensions",
      "Override safety grades with a recorded reason",
      "Platform settings, reports and announcements",
    ],
    to: "/login?role=admin",
    action: "login",
    restricted: true,
  },
];

export default function RoleExplorer() {
  const { isAuthenticated, user, homePath } = useAuth();
  const [selected, setSelected] = useState("student");
  const role = ROLES.find((item) => item.key === selected);
  const isCurrentRole = isAuthenticated && user?.role === role.key;

  return (
    <section className="border-y border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">One portal, four accountable roles</h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Students, restaurant partners, field monitoring officers and university administrators each get a workspace
          scoped to exactly what they are allowed to do. Pick a role to see what it can do.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-1" role="tablist" aria-label="Roles">
            {ROLES.map((item) => {
              const active = item.key === selected;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="role-panel"
                  onClick={() => setSelected(item.key)}
                  className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
                    active
                      ? `${item.tone.active} shadow-sm ring-4`
                      : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
                  }`}
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.tone.icon}`}>
                    <item.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
                    <span className="hidden truncate text-xs text-slate-500 sm:block">{item.tagline}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id="role-panel"
            role="tabpanel"
            key={role.key}
            className={`flex flex-col justify-between rounded-2xl border p-6 ring-4 transition-colors duration-300 lg:col-span-3 ${role.tone.active}`}
          >
            <div>
              <div className="flex items-center gap-3">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl ${role.tone.icon}`}>
                  <role.icon className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{role.label}</h3>
                  <p className="text-sm text-slate-500">{role.tagline}</p>
                </div>
              </div>
              <ul className="mt-5 space-y-2.5">
                {role.abilities.map((ability) => (
                  <li key={ability} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {ability}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-900/10 pt-5">
              {isAuthenticated ? (
                <Link to={homePath} className="btn-primary">
                  {isCurrentRole ? "Open my dashboard" : "Go to my dashboard"} <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link to={role.to} className="btn-primary">
                    Continue as {role.label} <ArrowRight className="h-4 w-4" />
                  </Link>
                  {role.restricted ? (
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Lock className="h-3.5 w-3.5" /> New accounts need the university authority code.
                    </span>
                  ) : (
                    <Link to={`/login?role=${role.key}`} className="text-sm font-semibold text-slate-600 hover:text-slate-900">
                      I already have an account
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
