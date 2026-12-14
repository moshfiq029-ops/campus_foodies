import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import PublicLayout from "./layouts/PublicLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import RoleGuard from "./layouts/RoleGuard";
import { useAuth } from "./context/AuthContext";
import { lazyPage } from "./components/lazyPage";

import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import RestaurantProfile from "./pages/RestaurantProfile";
import ProfilePage from "./pages/ProfilePage";
import ForbiddenPage from "./pages/ForbiddenPage";
import NotFoundPage from "./pages/NotFoundPage";

/* Dashboard screens are large and role-gated, so they are split out of the
   initial bundle and fetched the first time a visitor opens them. */
const StudentDiscover = lazyPage(() => import("./pages/student/StudentDiscover"));
const StudentComplaints = lazyPage(() => import("./pages/student/StudentComplaints"));
const StudentReviews = lazyPage(() => import("./pages/student/StudentReviews"));
const StudentOffers = lazyPage(() => import("./pages/student/StudentOffers"));

const OwnerOverview = lazyPage(() => import("./pages/owner/OwnerOverview"));
const OwnerMenu = lazyPage(() => import("./pages/owner/OwnerMenu"));
const OwnerSuppliers = lazyPage(() => import("./pages/owner/OwnerSuppliers"));
const OwnerComplaints = lazyPage(() => import("./pages/owner/OwnerComplaints"));
const OwnerReviews = lazyPage(() => import("./pages/owner/OwnerReviews"));
const OwnerOffers = lazyPage(() => import("./pages/owner/OwnerOffers"));
const OwnerPhotos = lazyPage(() => import("./pages/owner/OwnerPhotos"));
const OwnerOutlets = lazyPage(() => import("./pages/owner/OwnerOutlets"));
const OwnerProfile = lazyPage(() => import("./pages/owner/OwnerProfile"));
const OwnerPosts = lazyPage(() => import("./pages/owner/OwnerPosts"));
const OwnerMedia = lazyPage(() => import("./pages/owner/OwnerMedia"));
const OwnerSafety = lazyPage(() => import("./pages/owner/OwnerSafety"));
const OwnerPublicProfile = lazyPage(() => import("./pages/owner/OwnerPublicProfile"));

const NotificationsPage = lazyPage(() => import("./pages/NotificationsPage"));

const MonitoringOverview = lazyPage(() => import("./pages/monitoring/MonitoringOverview"));
const MonitoringGrievances = lazyPage(() => import("./pages/monitoring/MonitoringGrievances"));
const MonitoringEvidence = lazyPage(() => import("./pages/monitoring/MonitoringEvidence"));
const MonitoringInspections = lazyPage(() => import("./pages/monitoring/MonitoringInspections"));
const MonitoringSafety = lazyPage(() => import("./pages/monitoring/MonitoringSafety"));
const MonitoringSuppliers = lazyPage(() => import("./pages/monitoring/MonitoringSuppliers"));

const AdminOverview = lazyPage(() => import("./pages/admin/AdminOverview"));
const AdminApprovals = lazyPage(() => import("./pages/admin/AdminApprovals"));
const AdminOutlets = lazyPage(() => import("./pages/admin/AdminOutlets"));
const AdminUsers = lazyPage(() => import("./pages/admin/AdminUsers"));
const AdminReports = lazyPage(() => import("./pages/admin/AdminReports"));
const AdminSettings = lazyPage(() => import("./pages/admin/AdminSettings"));

/** Sends a signed-in visitor away from /login and /register. */
function GuestOnly({ children }) {
  const { isAuthenticated, booting, landingPath } = useAuth();
  const location = useLocation();
  if (booting) return null;
  if (isAuthenticated) return <Navigate to={landingPath(location.state?.from)} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route
          path="login"
          element={
            <GuestOnly>
              <AuthPage mode="login" />
            </GuestOnly>
          }
        />
        <Route
          path="register"
          element={
            <GuestOnly>
              <AuthPage mode="register" />
            </GuestOnly>
          }
        />
        <Route path="restaurants/:id" element={<RestaurantProfile />} />
        <Route path="forbidden" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route
        element={
          <RoleGuard roles={["student", "owner", "monitoring", "admin"]}>
            <DashboardLayout />
          </RoleGuard>
        }
      >
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notifications" element={<NotificationsPage />} />

        <Route
          path="student"
          element={
            <RoleGuard roles={["student"]}>
              <StudentDiscover />
            </RoleGuard>
          }
        />
        <Route
          path="student/complaints"
          element={
            <RoleGuard roles={["student"]}>
              <StudentComplaints />
            </RoleGuard>
          }
        />
        <Route
          path="student/reviews"
          element={
            <RoleGuard roles={["student"]}>
              <StudentReviews />
            </RoleGuard>
          }
        />
        <Route
          path="student/offers"
          element={
            <RoleGuard roles={["student"]}>
              <StudentOffers />
            </RoleGuard>
          }
        />

        <Route
          path="owner"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerOverview />
            </RoleGuard>
          }
        />
        <Route
          path="owner/menu"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerMenu />
            </RoleGuard>
          }
        />
        <Route
          path="owner/suppliers"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerSuppliers />
            </RoleGuard>
          }
        />
        <Route
          path="owner/complaints"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerComplaints />
            </RoleGuard>
          }
        />
        <Route
          path="owner/reviews"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerReviews />
            </RoleGuard>
          }
        />
        <Route
          path="owner/offers"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerOffers />
            </RoleGuard>
          }
        />
        <Route
          path="owner/photos"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerPhotos />
            </RoleGuard>
          }
        />
        <Route
          path="owner/outlets"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerOutlets />
            </RoleGuard>
          }
        />
        <Route
          path="owner/profile"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerProfile />
            </RoleGuard>
          }
        />
        <Route
          path="owner/posts"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerPosts />
            </RoleGuard>
          }
        />
        <Route
          path="owner/media"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerMedia />
            </RoleGuard>
          }
        />
        <Route
          path="owner/public-profile"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerPublicProfile />
            </RoleGuard>
          }
        />
        <Route
          path="owner/safety"
          element={
            <RoleGuard roles={["owner"]}>
              <OwnerSafety />
            </RoleGuard>
          }
        />

        <Route
          path="monitoring"
          element={
            <RoleGuard roles={["monitoring"]}>
              <MonitoringOverview />
            </RoleGuard>
          }
        />
        <Route
          path="monitoring/grievances"
          element={
            <RoleGuard roles={["monitoring"]}>
              <MonitoringGrievances />
            </RoleGuard>
          }
        />
        <Route
          path="monitoring/evidence"
          element={
            <RoleGuard roles={["monitoring"]}>
              <MonitoringEvidence />
            </RoleGuard>
          }
        />
        <Route
          path="monitoring/inspections"
          element={
            <RoleGuard roles={["monitoring"]}>
              <MonitoringInspections />
            </RoleGuard>
          }
        />
        <Route
          path="monitoring/safety"
          element={
            <RoleGuard roles={["monitoring"]}>
              <MonitoringSafety />
            </RoleGuard>
          }
        />
        <Route
          path="monitoring/suppliers"
          element={
            <RoleGuard roles={["monitoring"]}>
              <MonitoringSuppliers />
            </RoleGuard>
          }
        />

        <Route
          path="admin"
          element={
            <RoleGuard roles={["admin"]}>
              <AdminOverview />
            </RoleGuard>
          }
        />
        <Route
          path="admin/approvals"
          element={
            <RoleGuard roles={["admin"]}>
              <AdminApprovals />
            </RoleGuard>
          }
        />
        <Route
          path="admin/outlets"
          element={
            <RoleGuard roles={["admin"]}>
              <AdminOutlets />
            </RoleGuard>
          }
        />
        <Route
          path="admin/users"
          element={
            <RoleGuard roles={["admin"]}>
              <AdminUsers />
            </RoleGuard>
          }
        />
        <Route
          path="admin/reports"
          element={
            <RoleGuard roles={["admin"]}>
              <AdminReports />
            </RoleGuard>
          }
        />
        <Route
          path="admin/settings"
          element={
            <RoleGuard roles={["admin"]}>
              <AdminSettings />
            </RoleGuard>
          }
        />
      </Route>
    </Routes>
  );
}