import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  GraduationCap,
  Landmark,
  Lock,
  MapPin,
  ShieldAlert,
  Store,
  UserShield,
} from "lucide-react";
import { Field, FormError } from "../components/ui/Form";
import { Spinner } from "../components/States";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const ROLE_OPTIONS = [
  { value: "student", label: "Student", icon: GraduationCap, accent: "peer-checked:bg-slate-900 peer-checked:border-slate-900" },
  { value: "owner", label: "Restaurant Owner", icon: Store, accent: "peer-checked:bg-slate-900 peer-checked:border-slate-900" },
  { value: "monitoring", label: "Monitoring Team", icon: ClipboardCheck, accent: "peer-checked:bg-amber-600 peer-checked:border-amber-600" },
  { value: "admin", label: "System Admin", icon: UserShield, accent: "peer-checked:bg-rose-700 peer-checked:border-rose-700" },
];

const DEMO_ACCOUNTS = [
  { role: "Student", email: "student@campus.edu" },
  { role: "Owner", email: "owner@campus.edu" },
  { role: "Monitoring", email: "monitoring@campus.edu" },
  { role: "Admin", email: "admin@campus.edu" },
];

const AUTHORITY_ROLES = ["monitoring", "admin"];

/*
 * Campus photos live in frontend/public/images. They are applied as CSS
 * backgrounds on top of a gradient, so a missing file simply leaves the
 * gradient showing instead of a broken image.
 */
const CAMPUS_BACKDROP = "/images/diu-bg.jpg";
const CAMPUS_PANEL = "/images/diu-campus.jpg";

const ROLE_VALUES = ROLE_OPTIONS.map((option) => option.value);

/** ?role= from the landing page's role shortcuts; anything unknown falls back to student. */
const roleFromQuery = (searchParams) => {
  const role = searchParams.get("role");
  return ROLE_VALUES.includes(role) ? role : "student";
};

const emptyRegister = {
  role: "student",
  full_name: "",
  email: "",
  phone: "",
  password: "",
  student_id: "",
  department: "",
  restaurant_name: "",
  trade_license: "",
  location_gate: "",
  staff_id: "",
  authority_code: "",
};

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [loginForm, setLoginForm] = useState(() => ({
    email: "",
    password: "",
    role: roleFromQuery(searchParams),
  }));
  const [registerForm, setRegisterForm] = useState(() => ({
    ...emptyRegister,
    role: roleFromQuery(searchParams),
  }));
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const expired = searchParams.get("expired") === "1";
  const isAuthority = AUTHORITY_ROLES.includes(registerForm.role);

  const updateRegister = (field) => (event) =>
    setRegisterForm((current) => ({ ...current, [field]: event.target.value }));

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login({ email: loginForm.email, password: loginForm.password });
      toast.success(`Signed in as ${user.full_name}.`);
      // GuestOnly redirects once the session is committed, which keeps the
      // destination in sync with the freshly signed-in role.
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    const payload = {
      role: registerForm.role,
      full_name: registerForm.full_name,
      email: registerForm.email,
      phone: registerForm.phone,
      password: registerForm.password,
    };

    if (registerForm.role === "student") {
      payload.student_id = registerForm.student_id;
      payload.department = registerForm.department;
    } else if (registerForm.role === "owner") {
      payload.staff_id = registerForm.trade_license;
    } else {
      payload.staff_id = registerForm.staff_id;
      payload.authority_code = registerForm.authority_code;
      payload.department = registerForm.department;
    }

    try {
      const user = await register(payload);
      toast.success(
        user.role === "owner"
          ? "Account created. Register your outlet next so an admin can approve it."
          : "Account created successfully.",
      );
      // GuestOnly redirects once the session is committed.
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-4 py-10">
      {/* Full-page campus backdrop; the gradient above is the fallback. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: `url("${CAMPUS_BACKDROP}")` }}
      />
      {/* Dark slate/emerald veil with a light blur so the card stays the focus. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-slate-950/70 backdrop-blur-sm"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 22%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 82% 78%, rgba(6,78,59,0.35), transparent 50%)",
        }}
      />

      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl shadow-black/40 ring-1 ring-white/5 transition-all duration-300 md:grid-cols-5">
        {/* Campus branding panel */}
        <div className="relative isolate flex flex-col justify-between overflow-hidden bg-slate-900 p-7 text-white md:col-span-2">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-20 bg-cover bg-center"
            style={{ backgroundImage: `url("${CAMPUS_PANEL}")` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-950/90 via-slate-900/80 to-emerald-950/75"
          />

          <div>
            {/* Wraps to two lines on narrow phones instead of truncating the campus name. */}
            <span className="mb-5 inline-flex max-w-full items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold leading-snug tracking-wide text-emerald-50 shadow-sm backdrop-blur-md sm:rounded-full">
              <Landmark className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>Daffodil International University • Smart City, Ashulia</span>
            </span>
            <div className="mb-6 flex items-center gap-3">
              <span className="rounded-lg bg-emerald-500 p-2.5 text-slate-900 shadow-lg shadow-emerald-500/20">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <span className="text-lg font-bold tracking-wide">
                Campus <span className="text-emerald-400">Foodies</span>
              </span>
            </div>
            <h2 className="text-xl font-bold leading-snug">
              University Food Quality &amp; Safety Monitoring Portal
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-200/80">
              Authorized platform to ensure hygienic dining, transparent restaurant ratings, and direct
              student grievance resolution around the campus.
            </p>
          </div>

          <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-slate-100/90">
            <p className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              Verified hygiene &amp; inspection status
            </p>
            <p className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              Direct evidence-based complaint system
            </p>
            <p className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-sky-400" />
              Campus restaurant map &amp; daily offers
            </p>
          </div>
        </div>

        {/* Forms */}
        <div className="p-7 md:col-span-3">
          <div className="mb-6 flex border-b border-slate-200">
            <Link
              to="/login"
              className={`w-1/2 pb-3 text-center text-sm font-semibold transition ${
                isLogin
                  ? "border-b-2 border-slate-900 text-slate-900"
                  : "border-b-2 border-transparent text-slate-400 hover:text-slate-600"
              }`}
            >
              Portal Login
            </Link>
            <Link
              to="/register"
              className={`w-1/2 pb-3 text-center text-sm font-semibold transition ${
                !isLogin
                  ? "border-b-2 border-slate-900 text-slate-900"
                  : "border-b-2 border-transparent text-slate-400 hover:text-slate-600"
              }`}
            >
              New Registration
            </Link>
          </div>

          {expired && isLogin && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-800">
              Your session expired. Please sign in again.
            </div>
          )}

          <div className="mb-4 space-y-3">
            <FormError message={error} />
          </div>

          {isLogin ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <Field label="Select user role" htmlFor="login-role">
                <select
                  id="login-role"
                  className="input"
                  value={loginForm.role}
                  onChange={(event) =>
                    setLoginForm((current) => ({ ...current, role: event.target.value }))
                  }
                >
                  <option value="student">Student</option>
                  <option value="owner">Restaurant Owner</option>
                  <option value="monitoring">Monitoring Team (Authority)</option>
                  <option value="admin">System Admin</option>
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  The account&apos;s stored role always wins — this only helps you pick the right shortcut.
                </p>
              </Field>

              <Field label="University email / username" htmlFor="login-email">
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input"
                  placeholder="you@diu.edu.bd"
                  value={loginForm.email}
                  onChange={(event) =>
                    setLoginForm((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </Field>

              <Field
                label="Password"
                htmlFor="login-password"
                hint="Forgot your password? Contact the Food Safety Cell at Room 204, Admin Building."
              >
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    className="input pr-11"
                    placeholder="••••••••"
                    value={loginForm.password}
                    onChange={(event) =>
                      setLoginForm((current) => ({ ...current, password: event.target.value }))
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              <button type="submit" className="btn-secondary mt-2 w-full" disabled={busy}>
                {busy ? (
                  <>
                    <Spinner className="h-4 w-4" /> Signing in…
                  </>
                ) : (
                  <>
                    Sign in to portal <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Demo accounts · password Campus@123
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => setLoginForm({ ...loginForm, email: account.email, password: "Campus@123" })}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-[11px] transition hover:border-emerald-300 hover:bg-emerald-50"
                    >
                      <span className="block font-semibold text-slate-700">{account.role}</span>
                      <span className="block truncate text-slate-400">{account.email}</span>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <span className="label">Register as</span>
                <div className="grid grid-cols-2 gap-2">
                  {ROLE_OPTIONS.map((role) => (
                    <label key={role.value} className="cursor-pointer">
                      <input
                        type="radio"
                        name="role"
                        value={role.value}
                        checked={registerForm.role === role.value}
                        onChange={() =>
                          setRegisterForm((current) => ({ ...current, role: role.value }))
                        }
                        className="peer sr-only"
                      />
                      <span
                        className={`flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 p-2 text-center text-xs font-semibold text-slate-600 transition peer-checked:text-white ${role.accent}`}
                      >
                        <role.icon className="h-3.5 w-3.5" /> {role.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Full name" htmlFor="reg-name" required>
                  <input
                    id="reg-name"
                    required
                    minLength={3}
                    className="input"
                    placeholder="Enter full name"
                    value={registerForm.full_name}
                    onChange={updateRegister("full_name")}
                  />
                </Field>
                <Field label="Phone number" htmlFor="reg-phone" required>
                  <input
                    id="reg-phone"
                    required
                    className="input"
                    placeholder="017XXXXXXXX"
                    value={registerForm.phone}
                    onChange={updateRegister("phone")}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="University email" htmlFor="reg-email" required>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    className="input"
                    placeholder="you@diu.edu.bd"
                    value={registerForm.email}
                    onChange={updateRegister("email")}
                  />
                </Field>
                <Field label="Password" htmlFor="reg-password" required hint="Minimum 8 characters.">
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="input"
                    placeholder="••••••••"
                    value={registerForm.password}
                    onChange={updateRegister("password")}
                  />
                </Field>
              </div>

              {registerForm.role === "student" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Student ID" htmlFor="reg-student-id" required>
                    <input
                      id="reg-student-id"
                      required
                      className="input"
                      placeholder="e.g., 221-35-XXXX"
                      value={registerForm.student_id}
                      onChange={updateRegister("student_id")}
                    />
                  </Field>
                  <Field label="Department" htmlFor="reg-dept">
                    <input
                      id="reg-dept"
                      className="input"
                      placeholder="e.g., SWE / CSE"
                      value={registerForm.department}
                      onChange={updateRegister("department")}
                    />
                  </Field>
                </div>
              )}

              {registerForm.role === "owner" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Restaurant / hotel name" htmlFor="reg-res-name">
                      <input
                        id="reg-res-name"
                        className="input"
                        placeholder="e.g., Campus Dine"
                        value={registerForm.restaurant_name}
                        onChange={updateRegister("restaurant_name")}
                      />
                    </Field>
                    <Field label="Trade license / NID no." htmlFor="reg-license" required>
                      <input
                        id="reg-license"
                        required
                        className="input"
                        placeholder="Verification ID"
                        value={registerForm.trade_license}
                        onChange={updateRegister("trade_license")}
                      />
                    </Field>
                  </div>
                  <Field
                    label="Campus gate / area location"
                    htmlFor="reg-location"
                    hint="You can refine outlet details after creating the account."
                  >
                    <input
                      id="reg-location"
                      className="input"
                      placeholder="e.g., Gate 2, Opposite Main Hall"
                      value={registerForm.location_gate}
                      onChange={updateRegister("location_gate")}
                    />
                  </Field>
                  <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
                    Owner accounts can register their outlet immediately after sign-up. The outlet stays
                    hidden from students until an administrator approves it.
                  </p>
                </div>
              )}

              {isAuthority && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Employee / staff ID" htmlFor="reg-staff-id" required>
                      <input
                        id="reg-staff-id"
                        required
                        className="input"
                        placeholder="e.g., UNI-EMP-104"
                        value={registerForm.staff_id}
                        onChange={updateRegister("staff_id")}
                      />
                    </Field>
                    <Field
                      label="Authority secret code"
                      htmlFor="reg-secret"
                      required
                      className="[&_label]:text-rose-700"
                    >
                      <input
                        id="reg-secret"
                        type="password"
                        required
                        className="input border-rose-300 focus:border-rose-500 focus:ring-rose-500/20"
                        placeholder="Demo: UNI-AUTH-2026"
                        value={registerForm.authority_code}
                        onChange={updateRegister("authority_code")}
                      />
                    </Field>
                  </div>
                  <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-800">
                    <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                    Restricted role: a valid university secret code is mandatory to prevent unauthorized
                    access.
                  </p>
                </div>
              )}

              <button type="submit" className="btn-secondary mt-1 w-full" disabled={busy}>
                {busy ? (
                  <>
                    <Spinner className="h-4 w-4" /> Creating account…
                  </>
                ) : (
                  <>
                    Create account <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="text-center text-[11px] leading-relaxed text-slate-500">
                By registering you agree that submitted information is used solely for campus food safety
                monitoring.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}