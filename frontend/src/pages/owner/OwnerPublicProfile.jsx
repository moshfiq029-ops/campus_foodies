import { Link, Navigate } from "react-router-dom";
import { Eye, MapPin, Store } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import SafetyBadge from "../../components/SafetyBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { assetUrl } from "../../services/api";
import { useOwnedOutlets } from "../../hooks/useOwnedOutlets";
import { approvalStatusStyle } from "../../utils/constants";
import { initials } from "../../utils/format";

/**
 * "My restaurant profile": opens the signed-in owner's own public profile.
 * Outlets come from GET /restaurants, which the API scopes to the
 * authenticated owner, so the browser never chooses whose profile this is.
 */
export default function OwnerPublicProfile() {
  const { restaurants, loading, error, reload } = useOwnedOutlets();

  if (loading) {
    return (
      <div className="card">
        <LoadingState label="Finding your restaurant profile…" rows={2} />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={reload} />;

  // The common case, one outlet, goes straight to the profile students see.
  if (restaurants.length === 1) {
    return <Navigate to={`/restaurants/${restaurants[0]._id}`} replace />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My restaurant profile"
        subtitle="Open the public profile students see. Your edit controls appear on it because you are signed in as the owner."
        icon={<Eye className="h-5 w-5" />}
      />

      {restaurants.length === 0 ? (
        <EmptyState
          title="You have no restaurant profile yet"
          description="Register your outlet first. Once it is created you can customise its profile, and students see it after an admin approves it."
          icon={<Store className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {restaurants.map((outlet) => (
            <Link
              key={outlet._id}
              to={`/restaurants/${outlet._id}`}
              className="card group overflow-hidden transition hover:border-emerald-200 hover:shadow-md"
            >
              <div className="h-24 bg-slate-100">
                {outlet.cover_photo_url || outlet.photo_url ? (
                  <img
                    src={assetUrl(outlet.cover_photo_url || outlet.photo_url)}
                    alt=""
                    className="h-full w-full object-cover"
                    style={{ objectPosition: (outlet.cover_photo_url && outlet.cover_position) || "50% 50%" }}
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-slate-100 to-slate-200" />
                )}
              </div>
              <div className="flex items-end gap-3 px-4 pb-4">
                <span className="-mt-8 grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-900 text-lg font-bold text-emerald-400 ring-4 ring-white">
                  {outlet.profile_photo_url ? (
                    <img src={assetUrl(outlet.profile_photo_url)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    initials(outlet.restaurant_name)
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-2">
                  <p className="truncate font-semibold text-slate-900 group-hover:text-emerald-700">
                    {outlet.restaurant_name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> {outlet.location_gate}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={approvalStatusStyle(outlet.approval_status)}>{outlet.approval_status}</span>
                    <SafetyBadge grade={outlet.safety_status} />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
