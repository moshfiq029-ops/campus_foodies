import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Star, Trash2, UtensilsCrossed } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import RatingStars, { RatingInput } from "../../components/RatingStars";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import { restaurantApi, reviewApi } from "../../services/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { formatDateTime } from "../../utils/format";

export default function StudentReviews() {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();

  const [restaurants, setRestaurants] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ rating: 5, comment: "" });
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await restaurantApi.list({ sort: "name" });
      setRestaurants(result.restaurants);
      const mine = await Promise.all(
        result.restaurants.map((restaurant) =>
          reviewApi
            .list(restaurant._id)
            .then((rows) => rows.map((row) => ({ ...row, restaurant })))
            .catch(() => []),
        ),
      );
      setReviews(mine.flat().filter((row) => String(row.student_id?._id) === String(user?._id)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
    loadRestaurants();
  }, [loadRestaurants]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return "—";
    const total = reviews.reduce((sum, review) => sum + review.rating, 0);
    return (total / reviews.length).toFixed(1);
  }, [reviews]);

  const openEditor = (restaurant, existing) => {
    setEditing(existing || { restaurant });
    setForm(
      existing ? { rating: existing.rating, comment: existing.comment } : { rating: 5, comment: "" },
    );
    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      await reviewApi.create(editing.restaurant._id, form);
      toast.success(editing._id ? "Review updated." : "Review published.");
      setEditing(null);
      await loadRestaurants();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (review) => {
    const ok = await confirm({
      title: "Delete this review?",
      message: "Your rating will be removed from the outlet's average immediately.",
      confirmLabel: "Delete review",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await reviewApi.remove(review._id);
      toast.success("Review deleted.");
      await loadRestaurants();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const reviewedIds = new Set(reviews.map((review) => String(review.restaurant?._id)));
  const unreviewed = restaurants.filter((restaurant) => !reviewedIds.has(String(restaurant._id)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="My reviews"
        subtitle="One review per outlet. Editing a review updates the published copy instead of duplicating it."
        icon={<Star className="h-5 w-5" />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Reviews written" value={reviews.length} icon={<MessageSquare className="h-5 w-5" />} />
        <StatCard
          label="Average rating given"
          value={averageRating}
          icon={<Star className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Outlets not yet reviewed"
          value={unreviewed.length}
          icon={<UtensilsCrossed className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadRestaurants} />
      ) : loading ? (
        <div className="card">
          <LoadingState label="Loading your reviews…" rows={4} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Published reviews
            </h2>
            {reviews.length === 0 ? (
              <EmptyState
                title="You haven't reviewed any outlet yet"
                description="Your reviews help other students choose safe food on campus."
                icon={<Star className="h-6 w-6" />}
                action={
                  <Link to="/student" className="btn-primary">
                    Browse outlets
                  </Link>
                }
              />
            ) : (
              reviews.map((review) => (
                <article key={review._id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link
                        to={`/restaurants/${review.restaurant?._id}`}
                        className="font-semibold text-slate-900 hover:text-emerald-700"
                      >
                        {review.restaurant?.restaurant_name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {review.restaurant?.location_gate} • {formatDateTime(review.createdAt)}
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
                  <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      className="btn-outline py-1.5 text-xs"
                      onClick={() => openEditor(review.restaurant, review)}
                    >
                      Edit review
                    </button>
                    <button
                      type="button"
                      className="btn-ghost py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                      onClick={() => remove(review)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Waiting for your review
            </h2>
            {unreviewed.length === 0 ? (
              <div className="card p-5 text-sm text-slate-500">
                You have reviewed every approved outlet. Nice work!
              </div>
            ) : (
              <ul className="card divide-y divide-slate-100 overflow-hidden">
                {unreviewed.map((restaurant) => (
                  <li key={restaurant._id} className="flex items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {restaurant.restaurant_name}
                      </p>
                      <p className="truncate text-xs text-slate-500">{restaurant.location_gate}</p>
                    </div>
                    <button
                      type="button"
                      className="btn-primary shrink-0 px-3 py-1.5 text-xs"
                      onClick={() => openEditor(restaurant)}
                    >
                      Review
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?._id ? "Update your review" : "Write a review"}
        subtitle={editing?.restaurant?.restaurant_name}
        icon={<Star className="h-4 w-4" />}
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <div>
            <span className="label">Your rating</span>
            <RatingInput value={form.rating} onChange={(rating) => setForm((c) => ({ ...c, rating }))} />
          </div>

          <Field label="Comment" htmlFor="review-comment" required hint="3–800 characters.">
            <Input
              as="textarea"
              id="review-comment"
              required
              minLength={3}
              maxLength={800}
              rows={4}
              placeholder="How was the food, hygiene and service?"
              value={form.comment}
              onChange={(event) => setForm((current) => ({ ...current, comment: event.target.value }))}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : editing?._id ? "Update review" : "Publish review"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}