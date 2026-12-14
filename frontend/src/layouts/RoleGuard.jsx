import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LoadingState } from "../components/States";

/**
 * Blocks a route until the session is restored, then enforces role membership.
 * Unauthenticated visitors are sent to /login with a redirect back.
 */
export default function RoleGuard({ roles, children }) {
  const { user, booting, isAuthenticated } = useAuth();
  const location = useLocation();

  if (booting) {
    return (
      <div className="card mx-auto mt-16 max-w-md">
        <LoadingState label="Restoring your session…" rows={2} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />;
  }

  return children;
}