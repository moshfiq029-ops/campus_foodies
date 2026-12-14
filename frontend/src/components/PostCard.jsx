import { Film, Pencil, Trash2 } from "lucide-react";
import { assetUrl } from "../services/api";
import { formatDateTime, timeAgo } from "../utils/format";

/** Lays out 1–6 attachments the way a social feed does. */
function MediaGrid({ media, onOpen }) {
  if (!media?.length) return null;

  const columns =
    media.length === 1 ? "grid-cols-1" : media.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3";

  return (
    <div className={`mt-3 grid gap-1.5 ${columns}`}>
      {media.map((entry) => (
        <button
          key={entry._id || entry.url}
          type="button"
          onClick={() => onOpen?.(entry)}
          className={`group relative overflow-hidden rounded-xl bg-slate-100 ${
            media.length === 1 ? "aspect-[16/10]" : "aspect-square"
          }`}
        >
          {entry.type === "video" ? (
            <>
              <video
                src={assetUrl(entry.url)}
                className="h-full w-full object-cover"
                preload="metadata"
                muted
                playsInline
              />
              <span className="absolute inset-0 grid place-items-center bg-slate-900/25 text-white">
                <Film className="h-7 w-7" />
              </span>
            </>
          ) : (
            <img
              src={assetUrl(entry.url)}
              alt={entry.original_name || "Post photo"}
              className="h-full w-full object-cover transition group-hover:scale-[1.02]"
              loading="lazy"
            />
          )}
        </button>
      ))}
    </div>
  );
}

/**
 * One restaurant post. `onEdit`/`onDelete` are only passed by the owner-facing
 * screens, so a student view shows the post without management controls.
 */
export default function PostCard({ post, onEdit, onDelete, onOpenMedia }) {
  const media = post.media || [];
  const manageable = Boolean(onEdit || onDelete);

  return (
    <article className="card p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-xs font-bold text-slate-500">
            {post.restaurant_id?.profile_photo_url ? (
              <img
                src={assetUrl(post.restaurant_id.profile_photo_url)}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              (post.restaurant_id?.restaurant_name || post.author_id?.full_name || "R").slice(0, 1)
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">
              {post.restaurant_id?.restaurant_name || post.author_id?.full_name || "Restaurant"}
            </p>
            <p className="text-xs text-slate-500" title={formatDateTime(post.createdAt)}>
              {timeAgo(post.createdAt)}
              {post.edited_at ? " · edited" : ""}
              {post.is_published === false ? " · hidden" : ""}
            </p>
          </div>
        </div>

        {manageable && (
          <div className="flex shrink-0 items-center gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(post)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Edit post"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(post)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                aria-label="Delete post"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </header>

      {post.body && (
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{post.body}</p>
      )}

      <MediaGrid media={media} onOpen={onOpenMedia} />
    </article>
  );
}

export { MediaGrid };