import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { useAuth } from "../context/AuthContext";

/** Catch-all route for URLs that do not exist. */
export default function NotFoundPage() {
  const { isAuthenticated, homePath } = useAuth();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-100 text-slate-500 ring-1 ring-slate-200">
        <Compass className="h-8 w-8" />
      </span>

      <p className="mt-5 text-sm font-semibold uppercase tracking-widest text-emerald-600">404</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">
        The page you are looking for has moved, been removed, or never existed.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-outline">
          Browse outlets
        </Link>
        <Link to={isAuthenticated ? homePath : "/login"} className="btn-primary">
          {isAuthenticated ? "Go to my portal" : "Sign in"}
        </Link>
      </div>
    </div>
  );
}