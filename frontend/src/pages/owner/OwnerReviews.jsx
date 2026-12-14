import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Reply, Star } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import RatingStars from "../../components/RatingStars";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import OutletSelect from "../../components/ui/OutletSelect";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { reviewApi } from "../../services/endpoints";
import { useToast } from "../../context/ToastContext";
import { formatDateTime } from "../../utils/format";

export default function OwnerReviews() {
  const toast = useToast();
  const { restaurants, selected, selectedId, setSelectedId, loading: outletsLoading, error: outletError, reload } =
    useOwnedOutlets();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const [replying, setReplying] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadReviews = useCallback(async () => {
    if (!selectedId) {
      setReviews([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setReviews(await reviewApi.list(selectedId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const openReply = (review) => {
    setReplying(review);
    setReplyText(review.owner_reply || "");
    setFormError("");
  };

  const submitReply = async (event) => {
    event.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      await reviewApi.reply(replying._id, replyText.trim());
      toast.success("Reply published on your outlet profile.");
      setReplying(null);
      await loadReviews();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const stats = useMemo(() => {
    if (reviews.length === 0) return { average: 0, pendingReplies: 0, fiveStar: 0, lowRated: 0 };
    const total = reviews.reduce((sum, review) => sum + review.rating, 0);
    return {
      average: (total / reviews.length).toFixed(1),
      pendingReplies: reviews.filter((review) => !review.owner_reply).length,
      fiveStar: reviews.filter((review) => review.rating === 5).length,
      lowRated: reviews.filter((review) => review.rating <= 2).length,
    };
  }, [reviews]);

  const visible = useMemo(() => {
    if (filter === "unanswered") return reviews.filter((review) => !review.owner_reply);
    if (filter === "low") return reviews.filter((review) => review.rating <= 2);
    return reviews;
  }, [reviews, filter]);

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Student reviews" icon={<Star className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Reviews are attached to an outlet. Register yours to start collecting student feedback."
          icon={<Star className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student reviews"
        subtitle="Replying to a review publishes your response on the public outlet profile."
        icon={<Star className="h-5 w-5" />}
        actions={
          <OutletSelect
            restaurants={restaurants}
            value={selectedId}
            onChange={setSelectedId}
            className="hidden sm:flex"
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Average rating"
          value={stats.average || "—"}
          hint={`${reviews.length} review${reviews.length === 1 ? "" : "s"}`}
          icon={<Star className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Awaiting your reply"
          value={stats.pendingReplies}
          icon={<Reply className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard label="5-star reviews" value={stats.fiveStar} icon={<Star className="h-5 w-5" />} />
        <StatCard
          label="Low ratings (1–2)"
          value={stats.lowRated}
          hint="Reply promptly to build trust"
          icon={<MessageSquare className="h-5 w-5" />}
          tone="rose"
        />
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <span className="text-sm font-medium text-slate-600">Show</span>
        <select className="input w-auto min-w-[12rem]" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">All reviews</option>
          <option value="unanswered">Awaiting my reply</option>
          <option value="low">Low ratings only</option>
        </select>
        <OutletSelect
          restaurants={restaurants}
          value={selectedId}
          onChange={setSelectedId}
          className="sm:hidden"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadReviews} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading reviews…" rows={4} />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title={reviews.length === 0 ? "No reviews yet" : "Nothing matches this filter"}
          description={
            reviews.length === 0
              ? "Students can review your outlet once it is approved and listed on the discovery page."
              : "Try switching the filter back to all reviews."
          }
          icon={<Star className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-3">
          {visible.map((review) => (
            <article key={review._id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-800">
                    {review.student_id?.full_name || "Student"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {review.student_id?.student_id || ""}
                    {review.student_id?.department ? ` • ${review.student_id.department}` : ""} •{" "}
                    {formatDateTime(review.createdAt)}
                  </p>
                </div>
                <RatingStars value={review.rating} showValue={false} />
              </div>

              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {review.comment}
              </p>

              {review.owner_reply ? (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    Your reply
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-emerald-900">{review.owner_reply}</p>
                  <button
                    type="button"
                    className="mt-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                    onClick={() => openReply(review)}
                  >
                    Edit reply
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
                  <button type="button" className="btn-outline py-1.5 text-xs" onClick={() => openReply(review)}>
                    <Reply className="h-3.5 w-3.5" /> Reply publicly
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(replying)}
        onClose={() => setReplying(null)}
        title={replying?.owner_reply ? "Edit your reply" : "Reply to this review"}
        subtitle={selected?.restaurant_name}
        icon={<Reply className="h-4 w-4" />}
      >
        {replying && (
          <form onSubmit={submitReply} className="space-y-4">
            <FormError message={formError} />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600">
                  {replying.student_id?.full_name || "Student"}
                </p>
                <RatingStars value={replying.rating} showValue={false} size="xs" />
              </div>
              <p className="mt-1.5 text-sm text-slate-600">{replying.comment}</p>
            </div>

            <Field
              label="Your public reply"
              htmlFor="owner-reply"
              required
              hint="Keep it factual and courteous — every student can read this."
            >
              <Input
                as="textarea"
                id="owner-reply"
                required
                minLength={5}
                maxLength={500}
                rows={4}
                placeholder="Thank you for the feedback. Our kitchen team has been retrained on storage temperature…"
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-outline" onClick={() => setReplying(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "Publishing…" : "Publish reply"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}