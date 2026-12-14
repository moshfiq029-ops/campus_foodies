import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Film, Grid3x3, Images, Image as ImageIcon } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import MediaLightbox from "../../components/ui/MediaLightbox";
import OutletSelect from "../../components/ui/OutletSelect";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { postApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { formatDateTime } from "../../utils/format";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "image", label: "Photos" },
  { key: "video", label: "Videos" },
];

export default function OwnerMedia() {
  const {
    restaurants,
    selectedId,
    setSelectedId,
    loading: outletsLoading,
    error: outletError,
    reload,
  } = useOwnedOutlets();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [lightbox, setLightbox] = useState(null);

  const loadMedia = useCallback(async () => {
    if (!selectedId) {
      setPosts([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await postApi.mine({ restaurant_id: selectedId, limit: 200 });
      setPosts(result.posts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  /* Flattens every attachment across all posts, newest post first. */
  const entries = useMemo(
    () =>
      posts.flatMap((post) =>
        (post.media || []).map((media) => ({
          ...media,
          post_body: post.body,
          created_at: post.createdAt,
        })),
      ),
    [posts],
  );

  const images = entries.filter((entry) => entry.type !== "video");
  const videos = entries.filter((entry) => entry.type === "video");
  const shown = filter === "image" ? images : filter === "video" ? videos : entries;

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Media gallery" icon={<Images className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Media belongs to the posts of an outlet profile."
          icon={<Images className="h-6 w-6" />}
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
        title="Media gallery"
        subtitle="Every photo and video you have shared through posts, in one place."
        icon={<Images className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <Link to="/owner/posts" className="btn-primary">
              <ImageIcon className="h-4 w-4" /> Manage posts
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Attachments" value={entries.length} icon={<Grid3x3 className="h-5 w-5" />} />
        <StatCard label="Photos" value={images.length} icon={<ImageIcon className="h-5 w-5" />} tone="sky" />
        <StatCard label="Videos" value={videos.length} icon={<Film className="h-5 w-5" />} tone="violet" />
      </div>

      <div className="flex items-center gap-1.5">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === item.key
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadMedia} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading media…" rows={3} />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "No media yet" : `No ${filter === "image" ? "photos" : "videos"} yet`}
          description="Photos and videos you attach to a post appear here automatically."
          icon={<Images className="h-6 w-6" />}
          action={
            <Link to="/owner/posts" className="btn-primary">
              Create a post
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((entry) => (
            <button
              key={entry._id || entry.url}
              type="button"
              onClick={() => setLightbox(entry)}
              className="group relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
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
                  className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                  loading="lazy"
                />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/70 to-transparent px-2.5 py-2 text-left text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
                {formatDateTime(entry.created_at)}
              </span>
            </button>
          ))}
        </div>
      )}

      <MediaLightbox entry={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}