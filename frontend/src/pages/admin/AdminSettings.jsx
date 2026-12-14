import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bot,
  Database,
  Info,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import { ErrorState, LoadingState } from "../../components/States";
import { adminApi, chatbotApi } from "../../services/endpoints";
import { useToast } from "../../context/ToastContext";
import { cx } from "../../utils/format";

const TOGGLES = [
  {
    key: "auto_approve_restaurants",
    title: "Auto-approve new outlet registrations",
    effect:
      "When on, new outlet registrations (and owner resubmissions or identity changes) are approved immediately, without an admin licence check. Leave it off during term time so every trade licence is verified. New outlets still start Under Observation until inspected.",
    icon: ShieldCheck,
  },
  {
    key: "require_evidence_for_complaint",
    title: "Require photo evidence on complaints",
    effect:
      "When on, the server rejects any complaint that has no photo attached. This makes reports easier for the monitoring team to verify, but it stops students reporting problems they cannot photograph.",
    icon: Info,
  },
  {
    key: "public_safety_board",
    title: "Publish the public safety board",
    effect:
      "When on, signed-out visitors can see safety grades, hygiene scores and inspection history on the landing page, outlet profiles and offers. When off, those are removed from every public response and only signed-in users see them.",
    icon: Database,
  },
  {
    key: "maintenance_mode",
    title: "Maintenance mode",
    effect:
      "When on, the portal stays readable but every change (complaints, reviews, menu edits, registrations…) is refused for everyone except administrators. Sign-in keeps working. Use it only for short planned windows.",
    icon: Settings2,
  },
];

export default function AdminSettings() {
  const toast = useToast();

  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState("");
  const [statusLoading, setStatusLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const settings = await adminApi.settings();
      setSaved(settings);
      setDraft(settings);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setStatusLoading(true);
    setStatusError("");
    chatbotApi
      .status()
      .then(setStatus)
      .catch((err) => setStatusError(err.message))
      .finally(() => setStatusLoading(false));
  }, []);

  const dirtyKeys = useMemo(() => {
    if (!saved || !draft) return [];
    return TOGGLES.map((item) => item.key).filter((key) => saved[key] !== draft[key]);
  }, [saved, draft]);

  const toggle = (key) => setDraft((current) => ({ ...current, [key]: !current[key] }));

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const next = await adminApi.saveSettings({
        auto_approve_restaurants: Boolean(draft.auto_approve_restaurants),
        require_evidence_for_complaint: Boolean(draft.require_evidence_for_complaint),
        public_safety_board: Boolean(draft.public_safety_board),
        maintenance_mode: Boolean(draft.maintenance_mode),
      });
      setSaved(next);
      setDraft(next);
      toast.success("System settings saved for this server session.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setDraft(saved);
    toast.info("Reset to the values currently loaded from the server.");
  };

  const externalEnabled = Boolean(status?.external_ai_enabled);

  return (
    <div className="space-y-6">
      <PageHeader
        title="System settings"
        subtitle="Portal-wide switches, saved in the database. Changes take effect immediately, are enforced by the API, and survive restarts."
        icon={<Settings2 className="h-5 w-5" />}
        breadcrumb="Admin"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-outline"
              onClick={reset}
              disabled={loading || dirtyKeys.length === 0 || busy}
            >
              <RotateCcw className="h-4 w-4" /> Reset to loaded values
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={save}
              disabled={loading || dirtyKeys.length === 0 || busy}
            >
              <Save className="h-4 w-4" /> {busy ? "Saving…" : "Save settings"}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Unsaved changes"
          value={dirtyKeys.length}
          hint={
            dirtyKeys.length === 0
              ? "Everything matches the server"
              : `${dirtyKeys.length} toggle${dirtyKeys.length === 1 ? "" : "s"} differ from the server`
          }
          icon={<Info className="h-5 w-5" />}
          tone={dirtyKeys.length > 0 ? "amber" : "rose"}
        />
        <StatCard
          label="Safety board"
          value={draft?.public_safety_board ? "Public" : "Restricted"}
          hint="Who can see food safety grades"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Maintenance"
          value={draft?.maintenance_mode ? "On" : "Off"}
          hint="Student and owner access flag"
          icon={<Settings2 className="h-5 w-5" />}
          tone="slate"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading || !draft ? (
        <div className="card">
          <LoadingState label="Loading system settings…" rows={4} />
        </div>
      ) : (
        <section className="card overflow-hidden">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Portal toggles</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Saved values only affect the API process that is running right now.
              </p>
            </div>
            <span
              className={
                dirtyKeys.length === 0 ? "badge-safe" : "badge-warn"
              }
            >
              {dirtyKeys.length === 0 ? "Saved" : "Unsaved changes"}
            </span>
          </header>

          <ul className="divide-y divide-slate-100">
            {TOGGLES.map((item) => {
              const Icon = item.icon;
              const checked = Boolean(draft[item.key]);
              const changed = saved?.[item.key] !== draft[item.key];
              return (
                <li
                  key={item.key}
                  className={cx(
                    "flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between",
                    changed && "bg-amber-50/60",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cx(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                        checked ? "bg-rose-100 text-rose-600" : "bg-slate-100 text-slate-400",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {item.title}
                        {changed && <span className="ml-2 badge-warn">Modified</span>}
                      </p>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
                        {item.effect}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.title}
                    onClick={() => toggle(item.key)}
                    className={cx(
                      "relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500",
                      checked ? "bg-rose-600" : "bg-slate-300",
                    )}
                  >
                    <span
                      className={cx(
                        "inline-block h-5 w-5 transform rounded-full bg-white shadow transition",
                        checked ? "translate-x-5" : "translate-x-0.5",
                      )}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Chatbot environment</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Read-only. Tells you whether the campus assistant is answering from the local rule
              engine or from a configured external AI provider.
            </p>
          </div>
          <Bot className="h-4 w-4 text-slate-400" />
        </header>

        <div className="p-5">
          {statusLoading ? (
            <LoadingState label="Checking chatbot provider…" rows={2} />
          ) : statusError ? (
            <ErrorState message={statusError} />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    External AI provider
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Sparkles
                      className={cx("h-4 w-4", externalEnabled ? "text-emerald-600" : "text-slate-400")}
                    />
                    {externalEnabled ? "Enabled" : "Not configured"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Active provider
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {status?.provider || "built-in"}
                  </p>
                </div>
              </div>

              <p
                className={cx(
                  "rounded-xl border px-4 py-3 text-xs leading-relaxed",
                  externalEnabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-sky-200 bg-sky-50 text-sky-900",
                )}
              >
                {externalEnabled
                  ? "The chatbot is forwarding questions to the configured external provider, so answers depend on that service being reachable."
                  : "No external provider is configured, so the chatbot answers entirely from the built-in local rule engine over the portal database. No student data leaves the campus server."}
              </p>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Supported capabilities
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(status?.capabilities || []).length === 0 ? (
                    <span className="text-xs text-slate-500">No capabilities reported.</span>
                  ) : (
                    (status?.capabilities || []).map((capability) => (
                      <span key={capability} className="badge-neutral">
                        {capability}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
