import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldX } from "lucide-react";
import { useAuth } from "../context/AuthContext";

/** Shown when a signed-in user opens a portal that belongs to another role. */
export default function ForbiddenPage() {
  const { isAuthenticated, homePath } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
        <ShieldX className="h-8 w-8" />
      </span>

      <p className="mt-5 text-sm font-semibold uppercase tracking-widest text-rose-500">403</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Access denied</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">
        This page belongs to a different campus role. Your account does not have permission to view or change
        what is on it.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" /> Go back
        </button>
        <Link
          to={isAuthenticated ? homePath : "/"}
          className="btn-primary"
        >
          {isAuthenticated ? "Go to my portal" : "Return home"}
        </Link>
      </div>
    </div>
  );
}