import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  BellOff,
  CheckCheck,
  ClipboardCheck,
  Info,
  MessageSquareWarning,
  ShieldCheck,
  Star,
  Trash2,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { notificationApi } from "../services/endpoints";
import { formatDateTime, timeAgo } from "../utils/format";
import { announceNotificationsChanged } from "../components/NotificationBell";

const TYPE_META = {
  review: { label: "Review", icon: Star, tone: "bg-amber-50 text-amber-600" },
  complaint: { label: "Complaint", icon: MessageSquareWarning, tone: "bg-rose-50 text-rose-600" },
  approval: { label: "Approval", icon: ShieldCheck, tone: "bg-emerald-50 text-emerald-600" },
  inspection: { label: "Inspection", icon: ClipboardCheck, tone: "bg-sky-50 text-sky-600" },
  admin: { label: "Admin", icon: Info, tone: "bg-slate-100 text-slate-600" },
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
];

export default function NotificationsPage() {
  const toast = useToast();
  const confirm = useConfirm();

  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await notificationApi.list({ limit: 100 });
      setNotifications(result.notifications || []);
      setUnread(result.unread_count || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (notification) => {
    if (notification.is_read) return;
    setBusy(notification._id);
    try {
      const result = await notificationApi.markRead(notification._id);
      setNotifications((current) =>
        current.map((item) => (item._id === notification._id ? { ...item, is_read: true } : item)),
      );
      setUnread(result.unread_count ?? Math.max(unread - 1, 0));
      announceNotificationsChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  const markAll = async () => {
    setBusy("all");
    try {
      await notificationApi.markAllRead();
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
      setUnread(0);
      announceNotificationsChanged();
      toast.success("All notifications marked as read.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  const dismiss = async (notification) => {
    const ok = await confirm({
      title: "Dismiss this notification?",
      message: "It is permanently removed from your notification history.",
      confirmLabel: "Dismiss",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(notification._id);
    try {
      await notificationApi.remove(notification._id);
      setNotifications((current) => current.filter((item) => item._id !== notification._id));
      if (!notification.is_read) setUnread((value) => Math.max(value - 1, 0));
      announceNotificationsChanged();
      toast.success("Notification dismissed.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  const shown = filter === "unread" ? notifications.filter((item) => !item.is_read) : notifications;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Complaint updates, reviews, inspections, approvals and announcements for your account."
        icon={<Bell className="h-5 w-5" />}
        actions={
          <button
            type="button"
            className="btn-outline"
            onClick={markAll}
            disabled={unread === 0 || busy === "all"}
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total" value={notifications.length} icon={<Bell className="h-5 w-5" />} />
        <StatCard label="Unread" value={unread} icon={<BellOff className="h-5 w-5" />} tone="rose" />
        <StatCard
          label="Read"
          value={notifications.length - unread}
          icon={<CheckCheck className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      <div className="flex items-center gap-1.5">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === item.key
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {item.label}
            {item.key === "unread" && unread > 0 ? ` (${unread})` : ""}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading notifications…" rows={3} />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          title={filter === "unread" ? "You're all caught up" : "No notifications yet"}
          description={
            filter === "unread"
              ? "Every notification has been read."
              : "Updates about your complaints, outlets, approvals and campus announcements will appear here."
          }
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <ul className="space-y-2.5">
          {shown.map((notification) => {
            const meta = TYPE_META[notification.type] || TYPE_META.admin;
            const Icon = meta.icon;
            return (
              <li
                key={notification._id}
                className={`card flex items-start gap-3 p-4 ${
                  notification.is_read ? "" : "border-emerald-200 bg-emerald-50/40"
                }`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${meta.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800">{notification.title}</p>
                    {!notification.is_read && (
                      <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        new
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400" title={formatDateTime(notification.createdAt)}>
                      {timeAgo(notification.createdAt)}
                    </span>
                  </div>

                  {notification.body && (
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{notification.body}</p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
                    {notification.link && (
                      <Link
                        to={notification.link}
                        onClick={() => markRead(notification)}
                        className="text-emerald-700 hover:text-emerald-800"
                      >
                        Open
                      </Link>
                    )}
                    {!notification.is_read && (
                      <button
                        type="button"
                        onClick={() => markRead(notification)}
                        disabled={busy === notification._id}
                        className="text-slate-500 hover:text-slate-800"
                      >
                        Mark as read
                      </button>
                    )}
                    {notification.restaurant_id?.restaurant_name && (
                      <span className="font-normal text-slate-400">
                        {notification.restaurant_id.restaurant_name}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => dismiss(notification)}
                  disabled={busy === notification._id}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Dismiss notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}