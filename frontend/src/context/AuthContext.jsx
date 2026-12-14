import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../services/endpoints";
import { TOKEN_KEY, USER_KEY } from "../services/api";

const AuthContext = createContext(null);

const ROLE_HOME = {
  student: "/student",
  owner: "/owner",
  monitoring: "/monitoring",
  admin: "/admin",
};

/** Routes that every signed-in role may open, so they are safe redirect targets. */
const SHARED_PATHS = ["/profile", "/notifications"];

/**
 * Whether an account is allowed to open a path. Sign-in uses this to vet the
 * "redirect back" target, so a location left behind by a previous account cannot
 * bounce a fresh sign-in to /forbidden.
 */
export function allowsPath(user, pathname) {
  if (!user || !pathname) return false;
  if (SHARED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return true;
  }
  const home = ROLE_HOME[user.role];
  return Boolean(home) && (pathname === home || pathname.startsWith(`${home}/`));
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [booting, setBooting] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const persist = useCallback((nextUser, nextToken) => {
    setUser(nextUser);
    setToken(nextToken);
    if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
    else localStorage.removeItem(TOKEN_KEY);
    if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    else localStorage.removeItem(USER_KEY);
  }, []);

  // Revalidate a stored session on first load so a stale token cannot linger.
  useEffect(() => {
    let active = true;
    if (!localStorage.getItem(TOKEN_KEY)) {
      setBooting(false);
      return () => {
        active = false;
      };
    }

    authApi
      .me()
      .then((freshUser) => {
        if (active) persist(freshUser, localStorage.getItem(TOKEN_KEY));
      })
      .catch(() => {
        if (active) persist(null, null);
      })
      .finally(() => {
        if (active) setBooting(false);
      });

    return () => {
      active = false;
    };
  }, [persist]);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      persist(data.user, data.token);
      return data.user;
    },
    [persist],
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      persist(data.user, data.token);
      return data.user;
    },
    [persist],
  );

  const logout = useCallback(() => persist(null, null), [persist]);

  /** Adopts a re-issued session (after a password or email change). */
  const applySession = useCallback(
    (nextUser, nextToken) => persist(nextUser, nextToken || localStorage.getItem(TOKEN_KEY)),
    [persist],
  );

  const refreshUser = useCallback(async () => {
    const freshUser = await authApi.me();
    persist(freshUser, localStorage.getItem(TOKEN_KEY));
    return freshUser;
  }, [persist]);

  const hasRole = useCallback((...roles) => (user ? roles.includes(user.role) : false), [user]);

  /**
   * Picks a landing route for a freshly signed-in account: the page they were
   * blocked on when the session was valid, otherwise their role's home.
   */
  const landingPath = useCallback(
    (requested) => {
      if (!user) return "/login";
      if (allowsPath(user, requested)) return requested;
      return ROLE_HOME[user.role] || "/";
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      token,
      booting,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
      applySession,
      refreshUser,
      hasRole,
      homePath: user ? ROLE_HOME[user.role] : "/login",
      landingPath,
    }),
    [user, token, booting, login, register, logout, applySession, refreshUser, hasRole, landingPath],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside an AuthProvider.");
  return context;
}

export { ROLE_HOME };