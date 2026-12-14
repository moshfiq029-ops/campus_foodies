import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { notificationApi } from "../services/endpoints";
import { allowsPath, useAuth } from "../context/AuthContext";
import { timeAgo } from "../utils/format";
import { Spinner } from "./States";

const CHANGED_EVENT = "campus-foodies:notifications-changed";
const POLL_MS = 60000;
const PREVIEW_LIMIT = 8;

/** Lets any screen that reads or dismisses notifications refresh the bell badge. */
export function announceNotificationsChanged() {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/**
 * Header bell: unread badge (polled, and refreshed on focus or when another
 * screen changes notifications) plus a dropdown of the latest items.
 */
export default function NotificationBell({ onNavigate }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const ref = useRef(null);

  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (document.hidden) return;
      notificationApi
        .unreadCount()
        .then((count) => active && setUnread(count))
        .catch(() => {});
    };

    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener(CHANGED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onDocumentClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDocumentClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocumentClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const loadPreview = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await notificationApi.list({ limit: PREVIEW_LIMIT });
      setItems(result.notifications || []);
      setUnread(result.unread_count || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadPreview();
  };

  /** Server links are vetted so a stale or foreign route can never 404 the user. */
  const destinationFor = (notification) =>
    notification.link && allowsPath(user, notification.link) ? notification.link : "/notifications";

  const openNotification = async (notification) => {
    setOpen(false);
    onNavigate?.();
    if (!notification.is_read) {
      try {
        const result = await notificationApi.markRead(notification._id);
        setUnread(result.unread_count ?? Math.max(unread - 1, 0));
      } catch {
        // Navigation matters more than the read flag; the badge resyncs on the next poll.
      }
    }
    navigate(destinationFor(notification));
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setItems((current) => current.map((item) => ({ ...item, is_read: true })));
      setUnread(0);
    } catch (err) {
      setError(err.message);
    }
  };

  const badge = unread > 99 ? "99+" : unread;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        className="relative rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 transition hover:bg-slate-700"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-slate-900">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
            <p className="text-sm font-semibold">
              Notifications{unread > 0 && <span className="ml-1 text-rose-600">({unread})</span>}
            </p>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unread === 0}
              className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 disabled:cursor-not-allowed disabled:text-slate-300"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="grid place-items-center py-8 text-slate-400">
                <Spinner />
              </div>
            ) : error ? (
              <p className="px-4 py-6 text-center text-sm text-rose-600">{error}</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">You have no notifications yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((notification) => (
                  <li key={notification._id}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openNotification(notification)}
                      className={`flex w-full gap-2.5 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        notification.is_read ? "" : "bg-emerald-50/50"
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          notification.is_read ? "bg-transparent" : "bg-emerald-500"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{notification.title}</span>
                        {notification.body && (
                          <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">
                            {notification.body}
                          </span>
                        )}
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {timeAgo(notification.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to="/notifications"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="block border-t border-slate-100 px-4 py-2.5 text-center text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
