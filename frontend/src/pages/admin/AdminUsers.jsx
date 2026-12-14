import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  KeyRound,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { Field, FormGrid } from "../../components/ui/Form";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { adminApi, authApi } from "../../services/endpoints";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { useAuth } from "../../context/AuthContext";
import { ROLE_LABELS } from "../../utils/constants";
import { formatDate } from "../../utils/format";

const ROLE_OPTIONS = ["student", "owner", "monitoring", "admin"];
const AUTHORITY_ROLES = ["monitoring", "admin"];
const STATUS_OPTIONS = ["active", "suspended"];
const LIST_CAP = 300;

const ROLE_TONES = {
  student: "sky",
  owner: "emerald",
  monitoring: "violet",
  admin: "rose",
};

const ROLE_BADGES = {
  student: "badge-info",
  owner: "badge-safe",
  monitoring: "badge-warn",
  admin: "badge-danger",
};

const STAFF_FORM_DEFAULTS = {
  full_name: "",
  email: "",
  phone: "",
  password: "",
  role: "monitoring",
  staff_id: "",
  department: "",
};

export default function AdminUsers() {
  const toast = useToast();
  const confirm = useConfirm();
  const { user: me } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const role = searchParams.get("role") || "";
  const accountStatus = searchParams.get("account_status") || "";

  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rowBusy, setRowBusy] = useState("");

  const [staffModal, setStaffModal] = useState(false);
  const [staffForm, setStaffForm] = useState(STAFF_FORM_DEFAULTS);
  const [staffError, setStaffError] = useState("");
  const [staffBusy, setStaffBusy] = useState(false);

  const [roleTarget, setRoleTarget] = useState(null);
  const [roleForm, setRoleForm] = useState({ role: "student", authority_code: "" });
  const [roleError, setRoleError] = useState("");
  const [roleBusy, setRoleBusy] = useState(false);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setUsers(
        await adminApi.users({
          role: role || undefined,
          account_status: accountStatus || undefined,
          search: search || undefined,
        }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [role, accountStatus, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const handle = window.setTimeout(() => setSearch(searchDraft.trim()), 220);
    return () => window.clearTimeout(handle);
  }, [searchDraft]);

  const counts = useMemo(() => {
    const rows = users || [];
    const byRole = Object.fromEntries(ROLE_OPTIONS.map((item) => [item, 0]));
    let suspended = 0;
    rows.forEach((row) => {
      if (byRole[row.role] !== undefined) byRole[row.role] += 1;
      if (row.account_status === "suspended") suspended += 1;
    });
    return { byRole, suspended, loaded: rows.length };
  }, [users]);

  const isSelf = (row) => Boolean(me?._id) && String(row._id) === String(me._id);

  const toggleStatus = async (row) => {
    const nextStatus = row.account_status === "suspended" ? "active" : "suspended";
    const ok = await confirm({
      title: nextStatus === "suspended" ? "Suspend this account?" : "Reactivate this account?",
      message:
        nextStatus === "suspended"
          ? `${row.full_name} will be signed out and blocked from signing in again until you reactivate the account.`
          : `${row.full_name} will be able to sign in again immediately.`,
      confirmLabel: nextStatus === "suspended" ? "Suspend account" : "Reactivate account",
      tone: nextStatus === "suspended" ? "danger" : "primary",
    });
    if (!ok) return;

    setRowBusy(row._id);
    try {
      await adminApi.setStatus(row._id, nextStatus);
      toast.success(
        nextStatus === "suspended"
          ? `${row.full_name} has been suspended.`
          : `${row.full_name} is active again.`,
      );
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRowBusy("");
    }
  };

  const deleteUser = async (row) => {
    const ok = await confirm({
      title: "Delete this account permanently?",
      message: `${row.full_name} (${row.email}) will be removed along with their reviews. This cannot be undone. Owners who still have outlets on the portal cannot be deleted.`,
      confirmLabel: "Delete account",
      tone: "danger",
    });
    if (!ok) return;

    setRowBusy(row._id);
    try {
      await adminApi.removeUser(row._id);
      toast.success("User account deleted.");
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRowBusy("");
    }
  };

  const openRoleModal = (row) => {
    setRoleTarget(row);
    setRoleForm({ role: row.role, authority_code: "" });
    setRoleError("");
  };

  const submitRole = async (event) => {
    event.preventDefault();
    if (!roleTarget) return;

    if (roleForm.role === roleTarget.role) {
      setRoleError("Pick a different role, or cancel this dialog.");
      return;
    }
    if (AUTHORITY_ROLES.includes(roleForm.role) && !roleForm.authority_code.trim()) {
      setRoleError(
        "Granting monitoring or admin access requires the campus authority secret code.",
      );
      return;
    }

    setRoleBusy(true);
    setRoleError("");
    try {
      if (AUTHORITY_ROLES.includes(roleForm.role)) {
        const valid = await authApi.authorityCheck(roleForm.authority_code.trim());
        if (!valid) {
          setRoleError("That authority secret code is not valid.");
          return;
        }
      }

      await adminApi.assignRole(roleTarget._id, {
        role: roleForm.role,
        ...(AUTHORITY_ROLES.includes(roleForm.role)
          ? { authority_code: roleForm.authority_code.trim() }
          : {}),
      });
      toast.success(
        `${roleTarget.full_name} is now a ${ROLE_LABELS[roleForm.role] || roleForm.role}.`,
      );
      setRoleTarget(null);
      await load();
    } catch (err) {
      setRoleError(err.message);
    } finally {
      setRoleBusy(false);
    }
  };

  const submitStaff = async (event) => {
    event.preventDefault();
    const form = staffForm;

    if (form.full_name.trim().length < 3) {
      setStaffError("Full name must be at least 3 characters.");
      return;
    }
    if (!form.email.trim()) {
      setStaffError("Email address is required.");
      return;
    }
    if (!form.phone.trim()) {
      setStaffError("Phone number is required.");
      return;
    }
    if (form.password.length < 6) {
      setStaffError("Temporary password must be at least 6 characters.");
      return;
    }
    if (!form.staff_id.trim()) {
      setStaffError("Staff ID is required for authority accounts.");
      return;
    }

    setStaffBusy(true);
    setStaffError("");
    try {
      await adminApi.createStaff({
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
        role: form.role,
        staff_id: form.staff_id.trim(),
        department: form.department.trim(),
      });
      toast.success(
        `${ROLE_LABELS[form.role] || form.role} account created. Share the temporary password securely and ask them to change it after the first sign-in.`,
      );
      setStaffModal(false);
      setStaffForm(STAFF_FORM_DEFAULTS);
      await load();
    } catch (err) {
      setStaffError(err.message);
    } finally {
      setStaffBusy(false);
    }
  };

  const updateStaff = (key) => (event) =>
    setStaffForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="User accounts"
        subtitle={`Search every campus account, adjust roles and block abusive users. The list returns at most ${LIST_CAP} most-recent matches, so use the filters to narrow it.`}
        icon={<Users className="h-5 w-5" />}
        breadcrumb="Admin"
        actions={
          <button type="button" className="btn-primary" onClick={() => setStaffModal(true)}>
            <UserPlus className="h-4 w-4" /> Add staff account
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {ROLE_OPTIONS.map((item) => (
          <StatCard
            key={item}
            label={ROLE_LABELS[item]}
            value={counts.byRole[item]}
            hint="In the loaded list"
            icon={<UserCog className="h-5 w-5" />}
            tone={role === item ? "rose" : ROLE_TONES[item]}
            onClick={() => setFilter("role", role === item ? "" : item)}
            active={role === item}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Loaded accounts"
          value={counts.loaded}
          hint={`Cap of ${LIST_CAP} rows from the API`}
          icon={<Users className="h-5 w-5" />}
          tone="rose"
        />
        <StatCard
          label="Suspended"
          value={counts.suspended}
          hint="Blocked from signing in"
          icon={<UserX className="h-5 w-5" />}
          tone={accountStatus === "suspended" ? "rose" : "slate"}
          onClick={() =>
            setFilter("account_status", accountStatus === "suspended" ? "" : "suspended")
          }
          active={accountStatus === "suspended"}
        />
        <StatCard
          label="Authority staff"
          value={counts.byRole.monitoring + counts.byRole.admin}
          hint="Monitoring + administrators"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem] flex-1">
            <label className="label" htmlFor="user-search">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="user-search"
                className="input pl-9"
                placeholder="Name, email, student ID or staff ID"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="user-role">
              Role
            </label>
            <select
              id="user-role"
              className="input w-auto min-w-[10rem]"
              value={role}
              onChange={(event) => setFilter("role", event.target.value)}
            >
              <option value="">All roles</option>
              {ROLE_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {ROLE_LABELS[item]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="user-status">
              Status
            </label>
            <select
              id="user-status"
              className="input w-auto min-w-[9rem]"
              value={accountStatus}
              onChange={(event) => setFilter("account_status", event.target.value)}
            >
              <option value="">Any status</option>
              {STATUS_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setSearchDraft("");
              setSearch("");
              setSearchParams(new URLSearchParams(), { replace: true });
            }}
          >
            Clear filters
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading user accounts…" rows={5} />
        </div>
      ) : (users || []).length === 0 ? (
        <EmptyState
          title="No accounts match these filters"
          description="Try a different role or status, or clear the search box to see the most recently created accounts."
          icon={<Users className="h-6 w-6" />}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>ID</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(users || []).map((row) => {
                  const self = isSelf(row);
                  const busy = rowBusy === row._id;
                  return (
                    <tr key={row._id}>
                      <td>
                        <span className="font-medium text-slate-800">{row.full_name}</span>
                        {self && <span className="ml-2 badge-neutral">You</span>}
                      </td>
                      <td className="text-slate-600">{row.email}</td>
                      <td>
                        <span className={ROLE_BADGES[row.role] || "badge-neutral"}>
                          {ROLE_LABELS[row.role] || row.role}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-slate-600">
                        {row.student_id || row.staff_id || "—"}
                      </td>
                      <td className="text-slate-600">{row.department || "—"}</td>
                      <td>
                        <span
                          className={row.account_status === "suspended" ? "badge-danger" : "badge-safe"}
                        >
                          {row.account_status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-slate-600">
                        {formatDate(row.created_at)}
                      </td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-2">
                          {self ? (
                            <span className="text-xs text-slate-400">
                              Your own account cannot be changed here
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn-outline px-3 py-1.5 text-xs"
                                disabled={busy}
                                onClick={() => openRoleModal(row)}
                              >
                                <UserCog className="h-3.5 w-3.5" /> Role
                              </button>
                              <button
                                type="button"
                                className={
                                  row.account_status === "suspended"
                                    ? "btn-secondary px-3 py-1.5 text-xs"
                                    : "btn-outline px-3 py-1.5 text-xs"
                                }
                                disabled={busy}
                                onClick={() => toggleStatus(row)}
                              >
                                {row.account_status === "suspended" ? (
                                  <>
                                    <BadgeCheck className="h-3.5 w-3.5" /> Reactivate
                                  </>
                                ) : (
                                  <>
                                    <UserX className="h-3.5 w-3.5" /> Suspend
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                className="btn-danger px-3 py-1.5 text-xs"
                                disabled={busy}
                                onClick={() => deleteUser(row)}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title="Change account role"
        subtitle={roleTarget ? `${roleTarget.full_name} • currently ${ROLE_LABELS[roleTarget.role]}` : ""}
        icon={<UserCog className="h-5 w-5" />}
      >
        <form onSubmit={submitRole} className="space-y-4">
          {roleError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {roleError}
            </div>
          )}

          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            Changing a role rewrites which dashboard the account can reach. Students keep their
            student ID; granting <span className="font-semibold">Monitoring Team</span> or{" "}
            <span className="font-semibold">Administrator</span> access additionally requires the
            campus authority secret code.
          </p>

          <Field label="New role" htmlFor="role-select" required>
            <select
              id="role-select"
              className="input"
              value={roleForm.role}
              onChange={(event) =>
                setRoleForm((current) => ({ ...current, role: event.target.value }))
              }
            >
              {ROLE_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {ROLE_LABELS[item]}
                </option>
              ))}
            </select>
          </Field>

          {AUTHORITY_ROLES.includes(roleForm.role) && (
            <Field
              label="Authority secret code"
              htmlFor="role-code"
              required
              hint="Issued by the university vendor office. Verified before the role is granted."
            >
              <input
                id="role-code"
                className="input"
                placeholder="UNI-AUTH-XXXX"
                value={roleForm.authority_code}
                onChange={(event) =>
                  setRoleForm((current) => ({ ...current, authority_code: event.target.value }))
                }
              />
            </Field>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button type="button" className="btn-outline" onClick={() => setRoleTarget(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={roleBusy}>
              {roleBusy ? "Saving…" : "Save role"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={staffModal}
        onClose={() => setStaffModal(false)}
        title="Add a staff account"
        subtitle="Create a monitoring officer or administrator directly, without self-registration."
        icon={<UserPlus className="h-5 w-5" />}
        size="lg"
      >
        <form onSubmit={submitStaff} className="space-y-4">
          {staffError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {staffError}
            </div>
          )}

          <p className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-relaxed text-sky-900">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            Set a <span className="font-semibold">temporary password</span> of at least 6 characters
            and hand it over in person or through an official channel. The new user should change it
            from their profile straight after the first sign-in.
          </p>

          <FormGrid>
            <Field label="Full name" htmlFor="staff-name" required>
              <input
                id="staff-name"
                className="input"
                placeholder="e.g. Nusrat Jahan"
                value={staffForm.full_name}
                onChange={updateStaff("full_name")}
              />
            </Field>
            <Field label="Email" htmlFor="staff-email" required>
              <input
                id="staff-email"
                type="email"
                className="input"
                placeholder="name@campus.edu"
                value={staffForm.email}
                onChange={updateStaff("email")}
              />
            </Field>
            <Field label="Phone" htmlFor="staff-phone" required>
              <input
                id="staff-phone"
                className="input"
                placeholder="01XXXXXXXXX"
                value={staffForm.phone}
                onChange={updateStaff("phone")}
              />
            </Field>
            <Field
              label="Temporary password"
              htmlFor="staff-password"
              required
              hint="Minimum 6 characters."
            >
              <input
                id="staff-password"
                type="text"
                className="input"
                placeholder="Temporary password"
                value={staffForm.password}
                onChange={updateStaff("password")}
              />
            </Field>
            <Field label="Role" htmlFor="staff-role" required>
              <select
                id="staff-role"
                className="input"
                value={staffForm.role}
                onChange={updateStaff("role")}
              >
                <option value="monitoring">Monitoring Team</option>
                <option value="admin">Administrator</option>
              </select>
            </Field>
            <Field label="Staff ID" htmlFor="staff-id" required hint="Official campus ID.">
              <input
                id="staff-id"
                className="input"
                placeholder="e.g. MON-2026-014"
                value={staffForm.staff_id}
                onChange={updateStaff("staff_id")}
              />
            </Field>
            <Field
              label="Department"
              htmlFor="staff-department"
              className="sm:col-span-2"
              hint="Optional."
            >
              <input
                id="staff-department"
                className="input"
                placeholder="e.g. Campus Health & Safety"
                value={staffForm.department}
                onChange={updateStaff("department")}
              />
            </Field>
          </FormGrid>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setStaffModal(false);
                setStaffForm(STAFF_FORM_DEFAULTS);
                setStaffError("");
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={staffBusy}>
              {staffBusy ? "Creating…" : "Create account"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
