import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  MapPin,
  Star,
  MessageSquareWarning,
  ClipboardCheck,
  Landmark,
  Store,
  Search,
  UtensilsCrossed,
} from "lucide-react";
import { dashboardApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import TicketTracker from "../components/landing/TicketTracker";
import OutletDirectory from "../components/landing/OutletDirectory";
import OffersStrip from "../components/landing/OffersStrip";
import RoleExplorer from "../components/landing/RoleExplorer";

/* Served from frontend/public/images; the hero gradient shows if it is missing. */
const HERO_BACKDROP = "/images/diu-bg.jpg";

/*
 * Tailwind only ships classes it can see in full, so every tone spells out its
 * icon colours, hover border and link colour instead of building them.
 * `target` is a section id on this page; `focus` is an input to focus after scrolling.
 */
const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Verified hygiene grades",
    body: "Every outlet carries a live Grade A / Under Observation / Suspended status set by field officers after on-site inspection.",
    tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    hover: "hover:border-emerald-300",
    linkTone: "text-emerald-600 hover:text-emerald-700",
    link: { label: "Explore outlets", target: "outlets" },
  },
  {
    icon: MessageSquareWarning,
    title: "Evidence-based grievances",
    body: "Students file complaints with photos and receive a trackable ticket code. The monitoring team verifies, inspects and closes each case.",
    tone: "bg-rose-50 text-rose-600 ring-rose-100",
    hover: "hover:border-rose-300",
    linkTone: "text-rose-600 hover:text-rose-700",
    link: { label: "Track a ticket", target: "track-ticket", focus: "ticket-code" },
  },
  {
    icon: ClipboardCheck,
    title: "Transparent inspections",
    body: "Kitchen and storage scores are published, so the grade a restaurant carries is always traceable to a real inspection record.",
    tone: "bg-amber-50 text-amber-600 ring-amber-100",
    hover: "hover:border-amber-300",
    linkTone: "text-amber-600 hover:text-amber-700",
    link: { label: "See how it works", target: "workflow" },
  },
  {
    icon: MapPin,
    title: "Campus gate map",
    body: "Filter outlets by gate, opening hours and daily offers to find safe food near your faculty without leaving campus.",
    tone: "bg-sky-50 text-sky-600 ring-sky-100",
    hover: "hover:border-sky-300",
    linkTone: "text-sky-600 hover:text-sky-700",
    link: { label: "Filter by gate", target: "outlets" },
  },
  {
    icon: Star,
    title: "Student ratings",
    body: "One review per student per outlet keeps ratings honest, with owner replies published alongside the review.",
    tone: "bg-purple-50 text-purple-600 ring-purple-100",
    hover: "hover:border-purple-300",
    linkTone: "text-purple-600 hover:text-purple-700",
    link: { label: "Browse top-rated", target: "outlets" },
  },
  {
    icon: UtensilsCrossed,
    title: "Menus & live offers",
    body: "Owners publish menus and time-limited discount offers that appear instantly across student discovery and outlet profiles.",
    tone: "bg-teal-50 text-teal-600 ring-teal-100",
    hover: "hover:border-teal-300",
    linkTone: "text-teal-600 hover:text-teal-700",
    // The offers strip hides when nothing is live; scrollToSection then falls back to the outlets.
    link: { label: "See today's offers", target: "offers", fallback: "outlets" },
  },
];

const WORKFLOW = [
  {
    step: "01",
    title: "Student reports",
    body: "A grievance is filed with photo evidence and gets a unique ticket code.",
    badge: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/40",
  },
  {
    step: "02",
    title: "Team verifies",
    body: "The monitoring team reviews the evidence, then accepts or dismisses the case.",
    badge: "bg-sky-500/15 text-sky-300 ring-sky-400/40",
  },
  {
    step: "03",
    title: "Inspection happens",
    body: "An officer scores kitchen and storage hygiene out of 50 each.",
    badge: "bg-amber-500/15 text-amber-300 ring-amber-400/40",
  },
  {
    step: "04",
    title: "Grade updates",
    body: "The outlet's safety grade and score refresh automatically from the inspection.",
    badge: "bg-teal-500/15 text-teal-300 ring-teal-400/40",
  },
];

/* Served from frontend/public/images; a missing file just leaves the gradient. */
const CTA_TEXTURE = "/images/diu-campus.jpg";

/** Smooth-scroll to a section on this page (instant for reduced-motion users), then optionally focus a field. */
function scrollToSection({ target, fallback, focus }) {
  const section = document.getElementById(target) || (fallback && document.getElementById(fallback));
  if (!section) return;
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

export default function LandingPage() {
  const { isAuthenticated, homePath } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    // KPI counters only; the outlet grid fetches its own list. A failure just leaves dashes.
    dashboardApi
      .public()
      .then((payload) => active && setData(payload))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const restaurants = data?.restaurants;
  const complaints = data?.complaints;

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center"
          style={{ backgroundImage: `url("${HERO_BACKDROP}")` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-slate-950/90 via-slate-900/85 to-emerald-950/80"
        />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold leading-snug text-emerald-50 backdrop-blur-md sm:rounded-full">
              <Landmark className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              Daffodil International University • Smart City, Ashulia
            </span>
            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Know exactly what you&apos;re eating{" "}
              <span className="text-emerald-400">before you order.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              Campus Foodies publishes inspection results, hygiene grades and student grievances for every
              restaurant around the DIU campus, and gives every role one workspace to act on them.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <Link to={homePath} className="btn-primary">
                  Open my dashboard <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn-primary">
                    Create an account <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="btn border border-white/15 bg-white/10 text-slate-100 backdrop-blur hover:bg-white/20"
                  >
                    Sign in to portal
                  </Link>
                </>
              )}
              <a
                href="#outlets"
                className="flex items-center gap-1.5 px-1 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
              >
                <Search className="h-4 w-4" /> Browse outlets
              </a>
            </div>

            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {[
                { label: "Approved outlets", value: restaurants?.approved },
                { label: "Grade A kitchens", value: restaurants?.safe },
                { label: "Grievances resolved", value: complaints?.resolved },
              ].map((stat) => (
                <div key={stat.label}>
                  <dd className="text-2xl font-bold text-white sm:text-3xl">{stat.value ?? "—"}</dd>
                  <dt className="mt-1 text-[11px] font-medium uppercase tracking-wide text-slate-300">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>

            {/* Compact safety snapshot (was the right-hand card before the ticket tracker). */}
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              {[
                { icon: ShieldCheck, label: "Grade A", value: restaurants?.safe, tone: "text-emerald-300" },
                { icon: ShieldAlert, label: "Under observation", value: restaurants?.observed, tone: "text-amber-300" },
                { icon: ShieldX, label: "Suspended", value: restaurants?.suspended, tone: "text-rose-300" },
              ].map((row) => (
                <span
                  key={row.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-200"
                >
                  <row.icon className={`h-3.5 w-3.5 ${row.tone}`} />
                  {row.label}
                  <span className="font-bold text-white">{row.value ?? "—"}</span>
                </span>
              ))}
            </div>
          </div>

          <TicketTracker />
        </div>
      </section>

      <OutletDirectory />

      <OffersStrip />

      <RoleExplorer />

      {/* Features */}
      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Built for transparent campus dining
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Every grade, rating and offer on Campus Foodies traces back to a real inspection, review or owner
            action.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className={`card flex flex-col p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${feature.hover}`}
              >
                <span className={`grid h-11 w-11 place-items-center rounded-xl ring-1 ${feature.tone}`}>
                  <feature.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-500">{feature.body}</p>
                <button
                  type="button"
                  onClick={() => scrollToSection(feature.link)}
                  className={`group mt-4 inline-flex items-center gap-1 self-start text-xs font-semibold transition-colors ${feature.linkTone}`}
                >
                  {feature.link.label}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow: dark band, so the cards are glass rather than white */}
      <section id="workflow" className="scroll-mt-16 bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-white">How a grievance is closed</h2>
          <p className="mt-1 text-sm text-slate-400">
            Every complaint or inspection is traceable end-to-end — no untracked decisions.
          </p>

          <ol className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:flex lg:items-stretch lg:gap-0">
            {WORKFLOW.map((item, index) => (
              <li key={item.step} className="lg:flex lg:flex-1 lg:items-center">
                <div className="h-full rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/20 backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 lg:flex-1">
                  <span
                    className={`inline-grid h-10 min-w-10 place-items-center rounded-xl px-2 text-sm font-black tracking-wider ring-1 ${item.badge}`}
                  >
                    {item.step}
                  </span>
                  <h3 className="mt-4 font-semibold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{item.body}</p>
                </div>
                {index < WORKFLOW.length - 1 && (
                  <span aria-hidden="true" className="hidden shrink-0 px-2 text-slate-600 lg:block">
                    <ArrowRight className="h-5 w-5" />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-slate-900 pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative isolate overflow-hidden rounded-3xl border border-emerald-500/20 bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-900 px-6 py-10 shadow-2xl shadow-black/30 sm:px-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center opacity-[0.12] mix-blend-luminosity"
              style={{ backgroundImage: `url("${CTA_TEXTURE}")` }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-24 -top-24 -z-10 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl"
            />

            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> DIU Food Safety Cell
                </span>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Eating on campus today?
                </h2>
                <p className="mt-2 max-w-xl text-sm text-slate-300">
                  Check the inspection record of any outlet before you spend money, then file a grievance in
                  under a minute if something is wrong.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/register" className="btn-primary">
                  Register as a student <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/register"
                  className="btn border border-white/15 bg-white/10 text-slate-100 backdrop-blur hover:bg-white/20"
                >
                  <Store className="h-4 w-4" /> Register a restaurant
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}