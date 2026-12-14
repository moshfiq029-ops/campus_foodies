import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import Logo from "../components/Logo";
import NotificationBell from "../components/NotificationBell";
import ChatbotWidget from "../components/chat/ChatbotWidget";
import { useAuth } from "../context/AuthContext";
import { useConfirm } from "../context/ConfirmContext";
import { ROLE_LABELS } from "../utils/constants";
import { ID_LABEL, QUICK_ACTIONS, navItemsOf, portalFor } from "../utils/navigation";

function UserMenu({ onNavigate }) {
  const { user, logout } = useAuth();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocumentClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    onNavigate?.();
    const ok = await confirm({
      title: "Sign out?",
      message: "You will need to enter your credentials again to access the portal.",
      confirmLabel: "Sign out",
      tone: "danger",
    });
    if (ok) {
      logout();
      navigate("/login", { replace: true });
    }
  };

  const idValue = user?.student_id || user?.staff_id || "—";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-left transition hover:bg-slate-700"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-500 text-xs font-bold text-slate-900">
          {user?.full_name?.slice(0, 1).toUpperCase() || "U"}
        </span>
        <span className="hidden leading-tight sm:block">
                    <span className="block max-w-[9rem] truncate text-xs font-semibold text-white">{user?.full_name}</span>
          <span className="block text-[11px] text-slate-400">{ROLE_LABELS[user?.role]}</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-800">{user?.full_name}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
            <p className="mt-1.5 text-[11px] font-medium text-slate-500">
              {ID_LABEL[user?.role]}: <span className="font-semibold text-slate-700">{idValue}</span>
            </p>
          </div>
          <Link
            to="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50"
            role="menuitem"
          >
            <UserRound className="h-4 w-4 text-slate-400" /> Account settings
          </Link>
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50"
            role="menuitem"
          >
            <Bell className="h-4 w-4 text-slate-400" /> Notifications
          </Link>
          <Link
            to="/profile?tab=security"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50"
            role="menuitem"
          >
            <Settings className="h-4 w-4 text-slate-400" /> Security
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 border-t border-slate-100 px-4 py-2.5 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50"
            role="menuitem"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const portal = portalFor(user?.role);
  const PortalIcon = portal.icon;
  const quick = QUICK_ACTIONS[user?.role];
  const QuickIcon = quick?.icon;
  // Portals with grouped sections (the owner portal) get a sidebar instead of a top-bar menu.
  const sidebar = Boolean(portal.sections);
  const navItems = navItemsOf(portal);
  const compactNav = navItems.length > 8;
  // Breakpoint where the full menu replaces the hamburger.
  const desktopNav = sidebar ? "lg" : "xl";

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
      isActive
        ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
        : "text-slate-300 hover:bg-slate-800 hover:text-white"
    }`;

  const mobileNavLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
      isActive ? "bg-emerald-500/15 text-emerald-300" : "text-slate-300 hover:bg-slate-800"
    }`;

  return (
    <div className="app-shell flex min-h-screen flex-col">
      <nav className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900 text-white shadow-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`hidden shrink-0 rounded-lg p-2 sm:block ${portal.accent}`}>
              <PortalIcon className="h-5 w-5" />
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <Logo
                to={user?.role === "student" ? "/student" : `/${user?.role}`}
                size="sm"
                dark
              />
              <span
                className={`hidden shrink-0 rounded border px-2 py-0.5 text-xs lg:inline-block ${portal.badgeClass}`}
              >
                {portal.label}
              </span>
            </div>
          </div>

          <div className={sidebar ? "hidden" : "hidden items-center gap-1 xl:flex"}>
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={navLinkClass}
                title={compactNav ? label : undefined}
                aria-label={label}
              >
                <Icon className="h-4 w-4" />
                <span className={compactNav ? "hidden 2xl:inline" : undefined}>{label}</span>
              </NavLink>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {quick && (
              <Link
                to={quick.to}
                className={`hidden items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:flex ${
                  quick.tone === "danger"
                    ? "bg-rose-600 text-white hover:bg-rose-700"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                {QuickIcon && <QuickIcon className="h-3.5 w-3.5" />}
                <span className="hidden lg:inline">{quick.label}</span>
              </Link>
            )}
            <NotificationBell onNavigate={() => setMobileOpen(false)} />
            <UserMenu onNavigate={() => setMobileOpen(false)} />
            <button
              type="button"
              className={`rounded-lg border border-slate-700 bg-slate-800 p-2 transition hover:bg-slate-700 ${
                desktopNav === "lg" ? "lg:hidden" : "xl:hidden"
              }`}
              onClick={() => setMobileOpen((value) => !value)}
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div
            className={`max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-800 bg-slate-900 ${
              desktopNav === "lg" ? "lg:hidden" : "xl:hidden"
            }`}
          >
            <div className="mx-auto max-w-7xl space-y-1 px-4 py-3 sm:px-6 lg:px-8">
              {(portal.sections || [{ title: "", items: navItems }]).map((section) => (
                <div key={section.title || "nav"} className="space-y-1">
                  {section.title && (
                    <p className="px-3.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {section.title}
                    </p>
                  )}
                  {section.items.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      className={mobileNavLinkClass}
                      onClick={() => setMobileOpen(false)}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </NavLink>
                  ))}
                </div>
              ))}
              {quick && (
                <Link
                  to={quick.to}
                  onClick={() => setMobileOpen(false)}
                  className={`mt-2 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    quick.tone === "danger" ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"
                  }`}
                >
                  {QuickIcon && <QuickIcon className="h-4 w-4" />}
                  {quick.label}
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="hidden border-t border-slate-800 bg-slate-950/60 xl:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-[11px] sm:px-6 lg:px-8">
            <span className="text-slate-400">
              {ID_LABEL[user?.role]}: <strong className="text-slate-200">{user?.student_id || user?.staff_id || "—"}</strong>
            </span>
            <span className="text-slate-500">
              {user?.account_status === "suspended" ? "Account suspended" : "Authority verified session"}
            </span>
          </div>
        </div>
      </nav>

      {sidebar ? (
        <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 sm:px-6 lg:px-8">
          <aside className="hidden w-60 shrink-0 lg:block" aria-label={`${portal.label} navigation`}>
            <nav className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-5 overflow-y-auto py-8 pr-1">
              {portal.sections.map((section) => (
                <div key={section.title}>
                  <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {section.title}
                  </p>
                  <div className="space-y-0.5">
                    {section.items.map(({ to, label, icon: Icon, end }) => (
                      <NavLink
                        key={to}
                        to={to}
                        end={end}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "text-slate-600 hover:bg-white hover:text-slate-900"
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
          <main className="min-w-0 flex-1 py-6 sm:py-8">
            <Outlet />
          </main>
        </div>
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      )}

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            Campus Foodies — {ROLE_LABELS[user?.role]} workspace
            {user?.created_at ? ` • joined ${new Date(user.created_at).getFullYear()}` : ""}
          </span>
          <span>Food Safety Cell • Helpline 01700-000000</span>
        </div>
      </footer>

      <ChatbotWidget />
    </div>
  );
}