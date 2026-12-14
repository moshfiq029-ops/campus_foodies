import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowLeft, LifeBuoy, Phone } from "lucide-react";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import ChatbotWidget from "../components/chat/ChatbotWidget";

/** Navbar + footer shell for public pages (landing, login, register). */
export default function PublicLayout() {
  const { isAuthenticated, homePath } = useAuth();
  const location = useLocation();
  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";

  return (
    <div className="flex min-h-screen flex-col bg-slate-900">
      <nav className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 text-white shadow-lg shadow-black/20 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo to="/" />
            <span className="hidden rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-200 sm:inline-block">
              DIU Food Safety Portal
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4">
            {isAuthPage ? (
              <Link
                to="/"
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/10 sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Back to portal</span>
              </Link>
            ) : isAuthenticated ? (
              <Link to={homePath} className="btn-primary py-2 text-xs sm:text-sm">
                Go to my dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/10 sm:text-sm"
                >
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary py-2 text-xs sm:text-sm">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-emerald-500/20 bg-slate-950 text-slate-400">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 md:grid-cols-2 md:items-center lg:px-8">
          <div className="space-y-2">
            <Logo to="/" size="sm" />
            <p className="text-xs font-medium text-slate-300">Daffodil International University</p>
            <p className="max-w-sm text-xs leading-relaxed">
              Official campus dining transparency &amp; food safety monitoring platform.
            </p>
          </div>

          {/* Contact block: stacked and left-aligned on phones, right-aligned on wider screens. */}
          <address className="flex flex-col gap-2.5 text-xs not-italic md:items-end">
            <span className="flex items-start gap-2">
              <LifeBuoy className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <span className="font-semibold text-slate-200">Food Safety Cell</span>
                <span className="text-slate-500"> · </span>
                Room 204, Admin Building
              </span>
            </span>
            <a
              href="tel:01700000000"
              className="flex items-center gap-2 transition-colors hover:text-emerald-300"
            >
              <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <span className="font-semibold text-slate-200">Helpline</span>
                <span className="text-slate-500"> · </span>
                <span className="tabular-nums">01700-000000</span>
              </span>
            </a>
          </address>
        </div>

        {/*
          Bottom bar. The "Ask Food Assistant" button is fixed bottom-right: right
          padding from md up and extra bottom room on phones keep it off the
          copyright line. Left/right padding are set separately so px-* never
          competes with pr-48.
        */}
        <div className="border-t border-white/5">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 pb-24 pl-4 pr-4 pt-4 text-[11px] text-slate-500 sm:pl-6 sm:pr-6 md:flex-row md:items-center md:justify-between md:pb-4 md:pr-48 lg:pl-8">
            <span>
              © {new Date().getFullYear()} Campus Foodies — Daffodil International University
            </span>
            <span>Smart City, Ashulia, Dhaka</span>
          </div>
        </div>
      </footer>

      <ChatbotWidget />
    </div>
  );
}