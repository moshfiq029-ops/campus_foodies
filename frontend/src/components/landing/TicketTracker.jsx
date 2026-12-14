import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, CircleX, Loader2, MapPin, Search, Ticket } from "lucide-react";
import { complaintApi } from "../../services/endpoints";
import { formatDateTime } from "../../utils/format";

const STEPS = ["Submitted", "Pending Verification", "Under Inspection", "Resolved"];
const TICKET_PATTERN = /^CF-[0-9A-F]{8}$/;

/** Index of the last completed step; a dismissed ticket stops after verification. */
function progressOf(status) {
  if (status === "Resolved") return 3;
  if (status === "Under Inspection") return 2;
  return 1;
}

/**
 * Hero widget: anyone with a ticket code can follow its progress. The API
 * returns a status-only view to visitors (no complainant, text or evidence)
 * and limits failed lookups, so codes cannot be guessed in bulk.
 */
export default function TicketTracker() {
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    setTicket(null);
    if (!TICKET_PATTERN.test(normalized)) {
      setError("Ticket codes look like CF- followed by 8 letters or digits, e.g. CF-1A2B3C4D.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      setTicket(await complaintApi.track(normalized));
    } catch (err) {
      setError(err.status === 404 ? "No complaint found with that ticket code." : err.message);
    } finally {
      setLoading(false);
    }
  };

  const dismissed = ticket?.status === "Dismissed";
  const reached = ticket ? progressOf(ticket.status) : -1;

  return (
    <div
      id="track-ticket"
      className="scroll-mt-24 rounded-2xl border border-white/10 bg-slate-900/60 p-5 shadow-2xl shadow-black/30 backdrop-blur-md sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
          <Ticket className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Track your complaint ticket</p>
          <p className="text-xs text-slate-400">Live status from the monitoring team</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-4 flex gap-2">
        <label htmlFor="ticket-code" className="sr-only">
          Ticket code
        </label>
        <input
          id="ticket-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="CF-XXXXXXXX"
          maxLength={11}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-white placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
        />
        <button type="submit" className="btn-primary shrink-0 px-4" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          <span className="hidden sm:inline">Track</span>
        </button>
      </form>

      {error && (
        <p className="mt-3 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200" role="alert">
          {error}
        </p>
      )}

      {ticket ? (
        <div className="mt-5" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-sm font-semibold text-emerald-300">{ticket.ticket_code}</p>
              <p className="mt-0.5 text-xs text-slate-300">
                {ticket.issue_category}
                {ticket.restaurant_id?.restaurant_name && (
                  <>
                    {" · "}
                    <Link to={`/restaurants/${ticket.restaurant_id._id}`} className="font-medium text-white hover:underline">
                      {ticket.restaurant_id.restaurant_name}
                    </Link>
                  </>
                )}
              </p>
              {ticket.restaurant_id?.location_gate && (
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                  <MapPin className="h-3 w-3" /> {ticket.restaurant_id.location_gate}
                </p>
              )}
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                dismissed
                  ? "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/30"
                  : ticket.status === "Resolved"
                    ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30"
                    : "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30"
              }`}
            >
              {ticket.status}
            </span>
          </div>

          {/* Step progress */}
          <ol className="mt-5 grid grid-cols-4 gap-1.5">
            {STEPS.map((step, index) => {
              const done = index <= reached && !(dismissed && index > 1);
              const stopped = dismissed && index === 2;
              return (
                <li key={step} className="min-w-0">
                  <div
                    className={`h-1.5 rounded-full transition-colors duration-500 ${
                      stopped ? "bg-rose-400" : done ? "bg-emerald-400" : "bg-white/10"
                    }`}
                  />
                  <p
                    className={`mt-2 flex items-start gap-1 text-[10px] font-medium leading-tight sm:text-[11px] ${
                      stopped ? "text-rose-200" : done ? "text-emerald-100" : "text-slate-500"
                    }`}
                  >
                    {stopped ? (
                      <CircleX className="mt-px h-3 w-3 shrink-0" />
                    ) : done ? (
                      <CheckCircle2 className="mt-px h-3 w-3 shrink-0" />
                    ) : null}
                    <span>{stopped ? "Dismissed" : step}</span>
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-slate-400">
            <span>Filed {formatDateTime(ticket.createdAt)}</span>
            <span>
              {ticket.resolved_at ? `Closed ${formatDateTime(ticket.resolved_at)}` : `Updated ${formatDateTime(ticket.updatedAt)}`}
            </span>
          </div>
          {ticket.public_view && (
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Showing status only. Sign in as the student who filed it to see the full details.
            </p>
          )}
        </div>
      ) : (
        !error && (
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            Every grievance gets a ticket code when it is filed. Enter it to see where it stands: verification,
            inspection, then resolution.
          </p>
        )
      )}
    </div>
  );
}
