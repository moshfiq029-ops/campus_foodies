import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AtSign, BadgeCheck, KeyRound, Mail, ShieldCheck, Trash2, UserCog } from "lucide-react";
import PageHeader from "../components/PageHeader";
import { ErrorState } from "../components/States";
import { Field, FormError, FormGrid, Input } from "../components/ui/Form";
import { authApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { ROLE_LABELS } from "../utils/constants";
import { formatDate, initials } from "../utils/format";

const TABS = [
  { id: "details", label: "Personal details", icon: UserCog },
  { id: "security", label: "Password", icon: KeyRound },
  { id: "email", label: "Email address", icon: AtSign },
  { id: "danger", label: "Delete account", icon: Trash2 },
];

export default function ProfilePage() {
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { user, refreshUser, homePath, applySession, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((item) => item.id === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "details";

  const [details, setDetails] = useState({ full_name: "", phone: "", department: "" });
  const [detailsError, setDetailsError] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  const [passwords, setPasswords] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [emailForm, setEmailForm] = useState({ email: "", current_password: "" });
  const [emailError, setEmailError] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDetails({
      full_name: user.full_name || "",
      phone: user.phone || "",
      department: user.department || "",
    });
  }, [user]);

  const selectTab = (next) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    setDetailsError("");
    setSavingDetails(true);
    try {
      await authApi.updateProfile({
        full_name: details.full_name.trim(),
        phone: details.phone.trim(),
        department: details.department.trim(),
      });
      await refreshUser();
      toast.success("Profile updated.");
    } catch (err) {
      setDetailsError(err.message);
    } finally {
      setSavingDetails(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordError("");
    if (passwords.new_password !== passwords.confirm_password) {
      setPasswordError("The new password and its confirmation do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const session = await authApi.changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      // Older tokens are now refused by the API; keep this tab signed in with the new one.
      applySession(session.user, session.token);
      toast.success("Password updated. Any other devices signed in to this account were signed out.");
      setPasswords({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const saveEmail = async (event) => {
    event.preventDefault();
    setEmailError("");
    setSavingEmail(true);
    try {
      const session = await authApi.changeEmail({
        email: emailForm.email.trim(),
        current_password: emailForm.current_password,
      });
      applySession(session.user, session.token);
      setEmailForm({ email: "", current_password: "" });
      toast.success(`Email changed to ${session.user.email}. Use it the next time you sign in.`);
    } catch (err) {
      setEmailError(err.message);
    } finally {
      setSavingEmail(false);
    }
  };

  const deleteAccount = async (event) => {
    event.preventDefault();
    setDeleteError("");
    const ok = await confirm({
      title: "Delete your account permanently?",
      message:
        "Your account, reviews, posts, notifications and chat history are deleted and cannot be recovered.",
      confirmLabel: "Delete my account",
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await authApi.deleteAccount({ password: deletePassword });
      logout();
      toast.success("Your account has been deleted.");
      navigate("/login", { replace: true });
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  };

  if (!user) return <ErrorState message="Your session has expired. Please sign in again." />;

  const identifiers = [
    { label: "Email", value: user.email, icon: Mail },
    {
      label: user.role === "student" ? "Student ID" : "Staff / Trade ID",
      value: (user.role === "student" ? user.student_id : user.staff_id) || "—",
      icon: BadgeCheck,
    },
    { label: "Role", value: ROLE_LABELS[user.role] || user.role, icon: ShieldCheck },
    { label: "Member since", value: formatDate(user.created_at), icon: BadgeCheck },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account settings"
        subtitle="Your contact details, sign-in credentials and account controls."
        icon={<UserCog className="h-5 w-5" />}
      />

      {/* Identity summary --------------------------------------------------- */}
      <section className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-slate-900 text-xl font-bold text-emerald-400">
          {initials(user.full_name) || "?"}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-slate-900">{user.full_name}</h2>
          <p className="text-sm text-slate-500">
            {ROLE_LABELS[user.role] || user.role}
            {user.department ? ` • ${user.department}` : ""}
          </p>
          <span
            className={
              user.account_status === "suspended"
                ? "badge-danger mt-2"
                : "badge-safe mt-2"
            }
          >
            {user.account_status === "suspended" ? "Suspended" : "Active"}
          </span>
        </div>
        <Link to={homePath} className="btn-outline shrink-0">
          Back to my portal
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {identifiers.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card p-5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <Icon className="h-3.5 w-3.5" /> {label}
            </p>
            <p className="mt-1.5 truncate text-sm font-semibold text-slate-800" title={String(value)}>
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs --------------------------------------------------------------- */}
      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => selectTab(id)}
            className={
              tab === id
                ? "btn bg-slate-900 text-white"
                : "btn-outline"
            }
            aria-current={tab === id ? "page" : undefined}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === "details" ? (
        <section className="card p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Personal details
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Change your sign-in email from the Email address tab. Your role and institutional ID can only be
            changed by a university administrator.
          </p>

          <form onSubmit={saveDetails} className="mt-5 space-y-4">
            <FormError message={detailsError} />

            <FormGrid>
              <Field label="Full name" htmlFor="profile-name" required hint="3–80 characters.">
                <Input
                  id="profile-name"
                  required
                  minLength={3}
                  maxLength={80}
                  value={details.full_name}
                  onChange={(event) => setDetails((c) => ({ ...c, full_name: event.target.value }))}
                />
              </Field>

              <Field label="Phone" htmlFor="profile-phone" required hint="Bangladeshi mobile number.">
                <Input
                  id="profile-phone"
                  required
                  maxLength={20}
                  placeholder="01XXXXXXXXX"
                  value={details.phone}
                  onChange={(event) => setDetails((c) => ({ ...c, phone: event.target.value }))}
                />
              </Field>
            </FormGrid>

            <Field
              label="Department / unit"
              htmlFor="profile-department"
              hint="Optional, up to 80 characters."
            >
              <Input
                id="profile-department"
                maxLength={80}
                placeholder={user.role === "student" ? "Computer Science & Engineering" : "Food Safety Office"}
                value={details.department}
                onChange={(event) => setDetails((c) => ({ ...c, department: event.target.value }))}
              />
            </Field>

            <div className="flex justify-end pt-1">
              <button type="submit" className="btn-primary" disabled={savingDetails}>
                {savingDetails ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        </section>
      ) : tab === "security" ? (
        <section className="card p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Change password
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Choose a strong password with upper and lower case letters, a number and a symbol.
          </p>

          <form onSubmit={savePassword} className="mt-5 space-y-4">
            <FormError message={passwordError} />

            <Field label="Current password" htmlFor="profile-current" required>
              <Input
                id="profile-current"
                type="password"
                required
                autoComplete="current-password"
                value={passwords.current_password}
                onChange={(event) =>
                  setPasswords((c) => ({ ...c, current_password: event.target.value }))
                }
              />
            </Field>

            <FormGrid>
              <Field label="New password" htmlFor="profile-new" required hint="At least 8 characters.">
                <Input
                  id="profile-new"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwords.new_password}
                  onChange={(event) =>
                    setPasswords((c) => ({ ...c, new_password: event.target.value }))
                  }
                />
              </Field>

              <Field label="Confirm new password" htmlFor="profile-confirm" required>
                <Input
                  id="profile-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwords.confirm_password}
                  onChange={(event) =>
                    setPasswords((c) => ({ ...c, confirm_password: event.target.value }))
                  }
                />
              </Field>
            </FormGrid>

            <div className="flex justify-end pt-1">
              <button type="submit" className="btn-primary" disabled={savingPassword}>
                {savingPassword ? "Updating…" : "Update password"}
              </button>
            </div>
          </form>
        </section>
      ) : tab === "email" ? (
        <section className="card p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Change email address
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Currently <span className="font-semibold text-slate-700">{user.email}</span>. Confirm with your
            password; the new address is what you sign in with from now on.
          </p>

          <form onSubmit={saveEmail} className="mt-5 space-y-4">
            <FormError message={emailError} />
            <FormGrid>
              <Field label="New email address" htmlFor="profile-email" required>
                <Input
                  id="profile-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={emailForm.email}
                  onChange={(event) => setEmailForm((c) => ({ ...c, email: event.target.value }))}
                />
              </Field>
              <Field label="Current password" htmlFor="profile-email-password" required>
                <Input
                  id="profile-email-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={emailForm.current_password}
                  onChange={(event) =>
                    setEmailForm((c) => ({ ...c, current_password: event.target.value }))
                  }
                />
              </Field>
            </FormGrid>
            <div className="flex justify-end pt-1">
              <button type="submit" className="btn-primary" disabled={savingEmail}>
                {savingEmail ? "Saving…" : "Change email"}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="card border-rose-200 p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-rose-600">Delete account</h3>
          <p className="mt-1 text-sm text-slate-600">
            Permanently removes your account together with your reviews, posts, notifications and chat
            history. This cannot be undone.
          </p>
          {user.role === "owner" && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              Restaurant owners must delete their outlets first from{" "}
              <Link to="/owner/outlets" className="font-semibold underline">
                My outlets
              </Link>
              , so no restaurant is left without an owner.
            </p>
          )}

          <form onSubmit={deleteAccount} className="mt-5 space-y-4">
            <FormError message={deleteError} />
            <Field label="Confirm with your password" htmlFor="profile-delete-password" required>
              <Input
                id="profile-delete-password"
                type="password"
                required
                autoComplete="current-password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
              />
            </Field>
            <div className="flex justify-end pt-1">
              <button type="submit" className="btn-danger" disabled={deleting || !deletePassword}>
                <Trash2 className="h-4 w-4" /> {deleting ? "Deleting…" : "Delete my account"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}