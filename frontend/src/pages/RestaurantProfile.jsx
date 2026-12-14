import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Eye,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  Tag,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import SafetyBadge, { HygieneMeter } from "../components/SafetyBadge";
import RatingStars, { RatingInput } from "../components/RatingStars";
import Modal from "../components/Modal";
import MapEmbed from "../components/ui/MapEmbed";
import ImageUploader from "../components/ui/ImageUploader";
import MediaLightbox from "../components/ui/MediaLightbox";
import PostCard from "../components/PostCard";
import CoverPhoto from "../components/CoverPhoto";
import { CardSkeletonGrid, EmptyState, ErrorState, LoadingState } from "../components/States";
import { Field, FormError, Input } from "../components/ui/Form";
import { restaurantApi, reviewApi, complaintApi, photoApi, postApi } from "../services/endpoints";
import { assetUrl } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { COMPLAINT_CATEGORIES } from "../utils/constants";
import { formatDate, formatMoney, initials, timeAgo } from "../utils/format";

const TABS = [
  { key: "posts", label: "Posts", icon: Megaphone },
  { key: "photos", label: "Photos & videos", icon: ImageIcon },
  { key: "menu", label: "Menu", icon: UtensilsCrossed },
  { key: "reviews", label: "Reviews", icon: Star },
  { key: "safety", label: "Safety", icon: ShieldCheck },
  { key: "about", label: "About", icon: Info },
];

const emptyComplaint = { issue_category: COMPLAINT_CATEGORIES[0], details: "", photo: null };
const emptyReview = { rating: 5, comment: "" };
const POST_LIMIT = 12;

export default function RestaurantProfile() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [posts, setPosts] = useState([]);
  const [postPage, setPostPage] = useState(1);
  const [postPages, setPostPages] = useState(1);
  const [postsLoading, setPostsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("posts");
  const [lightbox, setLightbox] = useState(null);

  const [complaintOpen, setComplaintOpen] = useState(false);
  const [complaintForm, setComplaintForm] = useState(emptyComplaint);
  const [complaintError, setComplaintError] = useState("");
  const [complaintBusy, setComplaintBusy] = useState(false);
  const [ticket, setTicket] = useState("");

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState(emptyReview);
  const [reviewError, setReviewError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  const isStudent = user?.role === "student";

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profile, photoList] = await Promise.all([
        restaurantApi.get(id),
        photoApi.list(id).catch(() => []),
      ]);
      setData(profile);
      setPhotos(photoList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const loadPosts = useCallback(async () => {
    setPostsLoading(true);
    try {
      const result = await postApi.listForRestaurant(id, { page: postPage, limit: POST_LIMIT });
      setPosts(result.posts || []);
      setPostPages(result.pagination?.pages || 1);
    } catch {
      setPosts([]);
      setPostPages(1);
    } finally {
      setPostsLoading(false);
    }
  }, [id, postPage]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const restaurant = data?.restaurant;
  const inspections = data?.inspections || [];
  const safety = data?.safety;

  const deletePost = async (post) => {
    const ok = await confirm({
      title: "Delete this post?",
      message: "The post and every photo or video attached to it are permanently deleted.",
      confirmLabel: "Delete post",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await postApi.remove(post._id);
      setPosts((current) => current.filter((item) => item._id !== post._id));
      toast.success("Post deleted.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const isOwner = Boolean(
    restaurant?.owner_id &&
      user &&
      String(restaurant.owner_id._id || restaurant.owner_id) === String(user._id),
  );
  // Edit shortcuts lead into the owner portal, so only the outlet's own owner gets them.
  const canManage = isOwner;

  const menu = useMemo(() => data?.menu || [], [data]);
  const reviews = useMemo(() => data?.reviews || [], [data]);
  const offers = useMemo(() => data?.offers || [], [data]);

  const myReview = useMemo(
    () => reviews.find((item) => String(item.student_id?._id) === String(user?._id)),
    [reviews, user?._id],
  );

  const menuByCategory = useMemo(() => {
    const groups = new Map();
    menu.forEach((item) => {
      const key = item.category || "Other";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    return [...groups.entries()];
  }, [menu]);

  /* Every attachment on the loaded posts, flattened for the media tab. */
  const galleryMedia = useMemo(() => posts.flatMap((post) => post.media || []), [posts]);

  const openComplaint = () => {
    if (!isAuthenticated) return;
    setComplaintForm(emptyComplaint);
    setComplaintError("");
    setTicket("");
    setComplaintOpen(true);
  };

  const submitComplaint = async (event) => {
    event.preventDefault();
    setComplaintError("");
    setComplaintBusy(true);
    try {
      const created = await complaintApi.create({
        restaurant_id: id,
        issue_category: complaintForm.issue_category,
        details: complaintForm.details,
        photo: complaintForm.photo,
      });
      setTicket(created.ticket_code);
      setComplaintForm(emptyComplaint);
      toast.success(`Complaint filed. Ticket ${created.ticket_code}.`);
    } catch (err) {
      setComplaintError(err.message);
    } finally {
      setComplaintBusy(false);
    }
  };

  const openReview = () => {
    setReviewForm(myReview ? { rating: myReview.rating, comment: myReview.comment } : emptyReview);
    setReviewError("");
    setReviewOpen(true);
  };

  const submitReview = async (event) => {
    event.preventDefault();
    setReviewError("");
    setReviewBusy(true);
    try {
      await reviewApi.create(id, reviewForm);
      toast.success(myReview ? "Your review has been updated." : "Thanks for reviewing this outlet!");
      setReviewOpen(false);
      await load();
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setReviewBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="app-shell">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <CardSkeletonGrid count={3} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-shell">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <ErrorState message={error} onRetry={load} />
          <Link to="/" className="btn-outline mt-4">
            <ArrowLeft className="h-4 w-4" /> Back to portal
          </Link>
        </div>
      </div>
    );
  }

  if (!restaurant) return null;

  const cover = restaurant.cover_photo_url || restaurant.photo_url;
  // The saved framing belongs to the cover photo; the thumbnail fallback stays centred.
  const coverPosition = restaurant.cover_photo_url ? restaurant.cover_position : undefined;

  return (
    <div className="app-shell">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? "/student" : "/"}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to outlets
        </Link>

        {/* Facebook-style profile header */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <CoverPhoto src={cover} alt={`${restaurant.restaurant_name} cover`} position={coverPosition}>
            {!cover && (
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                <UtensilsCrossed className="h-12 w-12" />
              </div>
            )}

            {canManage && (
              <Link
                to="/owner/profile"
                className="absolute right-3 top-3 flex items-center gap-1.5 rounded-lg bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-slate-900"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit cover
              </Link>
            )}
          </CoverPhoto>

          <div className="px-4 pb-5 sm:px-6">
            <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex min-w-0 items-end gap-4">
                <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-900 text-2xl font-bold text-emerald-400 ring-4 ring-white sm:h-28 sm:w-28">
                  {restaurant.profile_photo_url ? (
                    <img
                      src={assetUrl(restaurant.profile_photo_url)}
                      alt={`${restaurant.restaurant_name} profile`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials(restaurant.restaurant_name) || <UtensilsCrossed className="h-8 w-8" />
                  )}
                </span>

                <div className="min-w-0 pb-1">
                  <h1 className="truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                    {restaurant.restaurant_name}
                  </h1>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 sm:text-sm">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {restaurant.location_gate}
                    </span>
                    {restaurant.opening_hours && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {restaurant.opening_hours}
                      </span>
                    )}
                    {restaurant.contact_phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {restaurant.contact_phone}
                      </span>
                    )}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <SafetyBadge grade={restaurant.safety_status} />
                    {restaurant.approval_status !== "approved" && (
                      <span className="badge-warn">{restaurant.approval_status} approval</span>
                    )}
                    {restaurant.rating_count > 0 && (
                      <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {Number(restaurant.rating_average || 0).toFixed(1)}
                        <span className="font-normal text-amber-600">({restaurant.rating_count})</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pb-1">
                {canManage && (
                  <>
                    <Link to="/owner" className="btn-outline py-2">
                      <LayoutDashboard className="h-4 w-4" /> Dashboard
                    </Link>
                    <Link to="/owner/profile" className="btn-outline py-2">
                      <Pencil className="h-4 w-4" /> Edit profile
                    </Link>
                    <Link to="/owner/posts?new=1" className="btn-primary py-2">
                      <Plus className="h-4 w-4" /> Create post
                    </Link>
                  </>
                )}
                {isStudent && (
                  <>
                    <button type="button" onClick={openReview} className="btn-outline py-2">
                      <Star className="h-4 w-4" /> {myReview ? "Edit review" : "Write review"}
                    </button>
                    <button type="button" onClick={openComplaint} className="btn-danger py-2">
                      <MessageSquareWarning className="h-4 w-4" /> Report an issue
                    </button>
                  </>
                )}
                {!isAuthenticated && (
                  <Link to="/login" className="btn-primary py-2">
                    Sign in to review or report
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-slate-100 border-t border-slate-200 sm:grid-cols-4">
            {[
              { label: "Hygiene score", value: `${restaurant.hygiene_score}/100` },
              { label: "Student rating", value: Number(restaurant.rating_average || 0).toFixed(1) },
              { label: "Reviews", value: restaurant.rating_count ?? 0 },
              { label: "Profile views", value: restaurant.view_count ?? 0 },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-3 text-center">
                <p className="text-lg font-bold text-slate-900">{stat.value}</p>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          <div className="flex overflow-x-auto border-t border-slate-200 px-2">
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                aria-current={tab === item.key ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-semibold transition ${
                  tab === item.key
                    ? "border-emerald-500 text-emerald-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <item.icon className="h-4 w-4" /> {item.label}
              </button>
            ))}
          </div>
        </div>

        {ticket && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
            <p className="text-sm font-semibold text-emerald-800">
              Complaint submitted. Your ticket ID is{" "}
              <span className="rounded bg-white px-1.5 py-0.5 font-mono text-emerald-700">{ticket}</span>
            </p>
            <p className="mt-1 text-xs text-emerald-700">
              The monitoring team will verify your evidence. You can follow progress from{" "}
              <Link to="/student/complaints" className="font-semibold underline">
                My Complaints
              </Link>
              .
            </p>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {tab === "posts" && (
              <div className="space-y-4">
                {canManage && (
                  <Link
                    to="/owner/posts?new=1"
                    className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4 text-sm font-semibold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                      <Plus className="h-4 w-4" />
                    </span>
                    Share something with your customers…
                  </Link>
                )}

                {postsLoading && posts.length === 0 ? (
                  <div className="card">
                    <LoadingState label="Loading posts…" rows={2} />
                  </div>
                ) : posts.length === 0 ? (
                  <EmptyState
                    title="No posts yet"
                    description={
                      canManage
                        ? "Publish your first update — photos of today's specials work well."
                        : "This outlet has not shared an update yet. Check back soon."
                    }
                    icon={<Megaphone className="h-6 w-6" />}
                  />
                ) : (
                  posts.map((post) => (
                    <PostCard
                      key={post._id}
                      post={post}
                      onOpenMedia={setLightbox}
                      onEdit={canManage ? (item) => navigate(`/owner/posts?edit=${item._id}`) : undefined}
                      onDelete={canManage ? deletePost : undefined}
                    />
                  ))
                )}

                {postPages > 1 && (
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <button
                      type="button"
                      className="btn-outline py-1.5"
                      disabled={postPage <= 1 || postsLoading}
                      onClick={() => setPostPage((value) => Math.max(value - 1, 1))}
                    >
                      Newer
                    </button>
                    <span className="text-xs font-medium text-slate-500">
                      Page {postPage} of {postPages}
                    </span>
                    <button
                      type="button"
                      className="btn-outline py-1.5"
                      disabled={postPage >= postPages || postsLoading}
                      onClick={() => setPostPage((value) => Math.min(value + 1, postPages))}
                    >
                      Older
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === "photos" && (
              <div className="space-y-5">
                {galleryMedia.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-slate-800">From posts</h3>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {galleryMedia.map((entry) => (
                        <button
                          key={entry._id || entry.url}
                          type="button"
                          onClick={() => setLightbox(entry)}
                          className="relative aspect-square overflow-hidden rounded-xl bg-slate-100"
                        >
                          {entry.type === "video" ? (
                            <video
                              src={assetUrl(entry.url)}
                              className="h-full w-full object-cover"
                              preload="metadata"
                              muted
                              playsInline
                            />
                          ) : (
                            <img
                              src={assetUrl(entry.url)}
                              alt={entry.original_name || "Food photo"}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-sm font-semibold text-slate-800">Approved gallery</h3>
                  {photos.length === 0 && galleryMedia.length === 0 ? (
                    <EmptyState
                      title="No photos yet"
                      description="Photos uploaded by the owner and students appear here once approved."
                      icon={<ImageIcon className="h-6 w-6" />}
                    />
                  ) : photos.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                      No separate gallery photos have been approved yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {photos.map((photo) => (
                        <figure key={photo._id} className="card overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setLightbox({ url: photo.file_url, type: "image" })}
                            className="block h-32 w-full"
                          >
                            <img
                              src={assetUrl(photo.file_url)}
                              alt={photo.caption || "Food photo"}
                              className="h-32 w-full object-cover"
                              loading="lazy"
                            />
                          </button>
                          {photo.caption && (
                            <figcaption className="px-3 py-2 text-xs text-slate-500">
                              {photo.caption}
                            </figcaption>
                          )}
                        </figure>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "menu" && (
              <div className="space-y-5">
                {menuByCategory.length === 0 ? (
                  <EmptyState
                    title="No menu items yet"
                    description="The owner has not published a menu for this outlet."
                    icon={<UtensilsCrossed className="h-6 w-6" />}
                  />
                ) : (
                  menuByCategory.map(([category, items]) => (
                    <div key={category} className="card overflow-hidden">
                      <div className="border-b border-slate-100 bg-slate-50 px-5 py-2.5">
                        <h3 className="text-sm font-semibold text-slate-700">{category}</h3>
                      </div>
                      <ul className="divide-y divide-slate-100">
                        {items.map((item) => (
                          <li key={item._id} className="flex items-center gap-4 px-5 py-3">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                              {item.photo_url ? (
                                <img
                                  src={assetUrl(item.photo_url)}
                                  alt={item.food_name}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="grid h-full w-full place-items-center text-slate-400">
                                  <UtensilsCrossed className="h-5 w-5" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-800">
                                {item.food_name}
                                {!item.is_available && (
                                  <span className="badge-neutral">Unavailable</span>
                                )}
                              </p>
                              {item.description && (
                                <p className="truncate text-xs text-slate-500">{item.description}</p>
                              )}
                            </div>
                            <span className="shrink-0 text-sm font-bold text-slate-900">
                              {formatMoney(item.price)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "reviews" && (
              <div className="space-y-4">
                {isStudent && (
                  <button type="button" onClick={openReview} className="btn-primary w-full sm:w-auto">
                    <Star className="h-4 w-4" /> {myReview ? "Edit your review" : "Write a review"}
                  </button>
                )}
                {reviews.length === 0 ? (
                  <EmptyState
                    title="No reviews yet"
                    description="Be the first student to review this outlet."
                    icon={<Star className="h-6 w-6" />}
                  />
                ) : (
                  reviews.map((review) => (
                    <div key={review._id} className="card p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">
                            {review.student_id?.full_name || "Student"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {review.student_id?.department || "—"} • {timeAgo(review.createdAt)}
                          </p>
                        </div>
                        <RatingStars value={review.rating} showValue={false} />
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{review.comment}</p>
                      {review.owner_reply && (
                        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Owner reply
                          </p>
                          <p className="mt-1 text-sm text-slate-600">{review.owner_reply}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "safety" && (
              <div className="space-y-4">
                <div className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Current safety status</p>
                      <p className="text-xs text-slate-500">
                        Set by the monitoring team after the latest inspection.
                      </p>
                    </div>
                    <SafetyBadge
                      grade={restaurant.safety_status}
                      showScore
                      score={restaurant.hygiene_score}
                      size="lg"
                    />
                  </div>
                  <HygieneMeter score={restaurant.hygiene_score} className="mt-4" />
                  {safety?.last_remarks && (
                    <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                      {safety.last_remarks}
                    </p>
                  )}
                </div>

                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Officer</th>
                        <th>Kitchen</th>
                        <th>Storage</th>
                        <th>Total</th>
                        <th>Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inspections.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-sm text-slate-500">
                            No inspections recorded yet.
                          </td>
                        </tr>
                      ) : (
                        inspections.map((inspection) => (
                          <tr key={inspection._id}>
                            <td className="whitespace-nowrap">{formatDate(inspection.inspected_at)}</td>
                            <td className="whitespace-nowrap">
                              {inspection.officer_id?.full_name || "—"}
                            </td>
                            <td>{inspection.kitchen_score}/50</td>
                            <td>{inspection.storage_score}/50</td>
                            <td className="font-semibold">{inspection.total_score}/100</td>
                            <td>
                              <SafetyBadge grade={inspection.decision_status} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "about" && (
              <div className="space-y-4">
                <div className="card p-5">
                  <h3 className="text-sm font-semibold text-slate-800">About this outlet</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {restaurant.description || "The owner has not added a description yet."}
                  </p>
                </div>

                <div className="card overflow-hidden">
                  <header className="border-b border-slate-100 px-5 py-3">
                    <h3 className="text-sm font-semibold text-slate-800">Details</h3>
                  </header>
                  <dl className="divide-y divide-slate-100">
                    {[
                      { label: "Gate / area", value: restaurant.location_gate, icon: MapPin },
                      { label: "Address", value: restaurant.address || "—", icon: MapPin },
                      { label: "Opening hours", value: restaurant.opening_hours || "—", icon: Clock },
                      { label: "Contact", value: restaurant.contact_phone || "—", icon: Phone },
                      { label: "Trade licence", value: restaurant.trade_license || "—", icon: ShieldCheck },
                      { label: "Profile views", value: restaurant.view_count ?? 0, icon: Eye },
                      {
                        label: "Complaints logged",
                        value: restaurant.complaint_count ?? 0,
                        icon: MessageSquareWarning,
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-start gap-3 px-5 py-3">
                        <row.icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <dt className="w-32 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-400">
                          {row.label}
                        </dt>
                        <dd className="min-w-0 flex-1 text-sm text-slate-700">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <MapEmbed
                  coordinates={restaurant.map_coordinates}
                  gate={restaurant.location_gate}
                  address={restaurant.address}
                  height="h-64"
                />
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            {offers.length > 0 && (
              <div className="card p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Tag className="h-4 w-4 text-emerald-600" /> Live offers
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {offers.map((offer) => (
                    <li
                      key={offer._id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 p-3"
                    >
                      <p className="text-sm font-semibold text-emerald-900">{offer.title}</p>
                      {offer.description && (
                        <p className="mt-0.5 text-xs text-emerald-700">{offer.description}</p>
                      )}
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-emerald-700">
                        {offer.discount_percent > 0 && (
                          <span className="rounded bg-white px-1.5 py-0.5 font-bold">
                            {offer.discount_percent}% off
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <CalendarClock className="h-3 w-3" /> until {formatDate(offer.valid_until)}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-800">Intro</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {restaurant.description || "No description provided."}
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" /> {restaurant.location_gate}
                </li>
                {restaurant.opening_hours && (
                  <li className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-slate-400" /> {restaurant.opening_hours}
                  </li>
                )}
                {restaurant.contact_phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-slate-400" /> {restaurant.contact_phone}
                  </li>
                )}
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-slate-400" />
                  <SafetyBadge grade={restaurant.safety_status} />
                </li>
              </ul>
            </div>

            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-800">Owner</h3>
              <p className="mt-2 text-sm text-slate-600">{restaurant.owner_id?.full_name || "—"}</p>
              <p className="text-xs text-slate-500">Trade license: {restaurant.trade_license || "—"}</p>
              {restaurant.owner_id?.phone && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Phone className="h-3 w-3" /> {restaurant.owner_id.phone}
                </p>
              )}
            </div>

            {isStudent && (
              <div className="card border-rose-200 bg-rose-50 p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-rose-900">
                  <MessageSquareWarning className="h-4 w-4" /> Something wrong?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-rose-700">
                  File a grievance with photo evidence. You can keep up to three open complaints per
                  outlet.
                </p>
                <button type="button" onClick={openComplaint} className="btn-danger mt-3 w-full py-2">
                  Report an issue
                </button>
              </div>
            )}

            <div className="card p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Truck className="h-4 w-4 text-slate-400" /> Supplier audits
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Supplier compliance is recorded by the owner and verified by field officers. Ask the
                monitoring team for the audit trail of this outlet.
              </p>
            </div>
          </div>
        </div>
      </div>

      <MediaLightbox entry={lightbox} onClose={() => setLightbox(null)} />

      {/* Complaint modal */}
      <Modal
        open={complaintOpen}
        onClose={() => setComplaintOpen(false)}
        title="Report a food safety issue"
        subtitle={restaurant.restaurant_name}
        icon={<MessageSquareWarning className="h-4 w-4" />}
      >
        <form onSubmit={submitComplaint} className="space-y-4">
          <FormError message={complaintError} />

          <Field label="Issue category" htmlFor="issue-category" required>
            <select
              id="issue-category"
              className="input"
              value={complaintForm.issue_category}
              onChange={(event) =>
                setComplaintForm((current) => ({ ...current, issue_category: event.target.value }))
              }
            >
              {COMPLAINT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="What happened?"
            htmlFor="issue-details"
            required
            hint="10–1500 characters. Include what you ordered and when."
          >
            <Input
              as="textarea"
              id="issue-details"
              required
              minLength={10}
              maxLength={1500}
              rows={5}
              placeholder="Describe the issue in detail…"
              value={complaintForm.details}
              onChange={(event) =>
                setComplaintForm((current) => ({ ...current, details: event.target.value }))
              }
            />
          </Field>

          <ImageUploader
            label="Photo evidence (optional)"
            value={complaintForm.photo}
            onChange={(photo) => setComplaintForm((current) => ({ ...current, photo }))}
            previewClassName="h-36 w-full"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setComplaintOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-danger" disabled={complaintBusy}>
              {complaintBusy ? "Submitting…" : "Submit complaint"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Review modal */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title={myReview ? "Update your review" : "Review this outlet"}
        subtitle={restaurant.restaurant_name}
        icon={<Star className="h-4 w-4" />}
      >
        <form onSubmit={submitReview} className="space-y-4">
          <FormError message={reviewError} />

          <div>
            <span className="label">Your rating</span>
            <RatingInput
              value={reviewForm.rating}
              onChange={(rating) => setReviewForm((current) => ({ ...current, rating }))}
            />
          </div>

          <Field label="Your review" htmlFor="review-comment" required hint="3–800 characters.">
            <Input
              as="textarea"
              id="review-comment"
              required
              minLength={3}
              maxLength={800}
              rows={4}
              placeholder="How was the food and hygiene?"
              value={reviewForm.comment}
              onChange={(event) =>
                setReviewForm((current) => ({ ...current, comment: event.target.value }))
              }
            />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setReviewOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={reviewBusy}>
              {reviewBusy ? "Saving…" : myReview ? "Update review" : "Publish review"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}