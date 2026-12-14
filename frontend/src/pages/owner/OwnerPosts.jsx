import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Film, ImagePlus, Megaphone, Plus, Send, X } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import PostCard from "../../components/PostCard";
import MediaPicker from "../../components/ui/MediaPicker";
import MediaLightbox from "../../components/ui/MediaLightbox";
import OutletSelect from "../../components/ui/OutletSelect";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError, Input } from "../../components/ui/Form";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { postApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";

const MAX_BODY = 2000;
const MAX_MEDIA = 6;

export default function OwnerPosts() {
  const toast = useToast();
  const confirm = useConfirm();
  const {
    restaurants,
    selected,
    selectedId,
    setSelectedId,
    loading: outletsLoading,
    error: outletError,
    reload,
  } = useOwnedOutlets();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lightbox, setLightbox] = useState(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);

  const loadPosts = useCallback(async () => {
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
    loadPosts();
  }, [loadPosts]);

  const resetComposer = () => {
    setComposerOpen(false);
    setEditing(null);
    setBody("");
    setFiles([]);
    setRemoved([]);
    setFormError("");
  };

  const openCreate = () => {
    resetComposer();
    setComposerOpen(true);
  };

  const openEdit = (post) => {
    setEditing(post);
    setBody(post.body || "");
    setFiles([]);
    setRemoved([]);
    setFormError("");
    setComposerOpen(true);
  };

  // Deep links from the public profile: ?new=1 opens the composer and
  // ?edit=<postId> opens that post. The API only returns another outlet's
  // unpublished post to its owner, and refuses to update anyone else's.
  const [searchParams, setSearchParams] = useSearchParams();
  const editParam = searchParams.get("edit");
  const newParam = searchParams.get("new");
  useEffect(() => {
    if (outletsLoading || (!editParam && !newParam)) return;
    const clearParams = () => setSearchParams({}, { replace: true });
    if (newParam) {
      // Deferred a tick so the modal opens after this render, not inside the effect.
      Promise.resolve().then(() => {
        openCreate();
        clearParams();
      });
      return;
    }
    postApi
      .get(editParam)
      .then((post) => {
        const outletId = String(post.restaurant_id?._id || post.restaurant_id);
        if (!restaurants.some((item) => item._id === outletId)) {
          toast.error("You can only edit posts on your own restaurant.");
          return;
        }
        setSelectedId(outletId);
        openEdit(post);
      })
      .catch((err) => toast.error(err.message))
      .finally(clearParams);
    // openCreate/openEdit are stable in practice; re-running on every render would reopen the modal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editParam, newParam, outletsLoading]);

  const keptMedia = editing ? (editing.media || []).filter((m) => !removed.includes(m._id)) : [];
  const totalMedia = keptMedia.length + files.length;

  const pickMedia = (next) => {
    if (next.length + keptMedia.length > MAX_MEDIA) {
      setFormError(`A post can hold at most ${MAX_MEDIA} attachments.`);
      return;
    }
    setFormError("");
    setFiles(next);
  };

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed && totalMedia === 0) {
      setFormError("Write something or attach at least one photo or video.");
      return;
    }
    setFormError("");
    setBusy(true);
    // Only show a progress bar when files are actually being sent.
    const onProgress = files.length ? setProgress : undefined;
    if (files.length) setProgress(0);
    try {
      if (editing) {
        await postApi.update(editing._id, { body: trimmed, files, removeMediaIds: removed, onProgress });
        toast.success("Post updated.");
      } else {
        await postApi.create(selectedId, { body: trimmed, files, onProgress });
        toast.success("Post published.");
      }
      resetComposer();
      await loadPosts();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const remove = async (post) => {
    const ok = await confirm({
      title: "Delete this post?",
      message: "The post and every photo or video attached to it are permanently deleted.",
      confirmLabel: "Delete post",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await postApi.remove(post._id);
      toast.success("Post deleted.");
      await loadPosts();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Posts" icon={<Megaphone className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Posts are published to an outlet profile."
          icon={<Megaphone className="h-6 w-6" />}
          action={
            <Link to="/owner/outlets?new=1" className="btn-primary">
              Register my outlet
            </Link>
          }
        />
      </div>
    );
  }

  const withMedia = posts.filter((post) => (post.media || []).length > 0).length;
  const videoCount = posts.reduce(
    (total, post) => total + (post.media || []).filter((m) => m.type === "video").length,
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Posts"
        subtitle="Share daily specials, new dishes and kitchen updates with your customers."
        icon={<Megaphone className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <button type="button" className="btn-primary" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New post
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Published posts" value={posts.length} icon={<Megaphone className="h-5 w-5" />} />
        <StatCard
          label="Posts with media"
          value={withMedia}
          icon={<ImagePlus className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard label="Videos" value={videoCount} icon={<Film className="h-5 w-5" />} tone="violet" />
      </div>

      {selected && selected.approval_status !== "approved" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <p className="font-semibold">Your outlet is still awaiting approval.</p>
          <p className="mt-0.5 text-amber-800">
            You can prepare posts now — they become visible to students as soon as an admin approves{" "}
            {selected.restaurant_name}.
          </p>
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={loadPosts} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading posts…" rows={3} />
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts yet"
          description="Your first post could be today's menu or a photo of the kitchen. Students see posts in the Posts tab of your public profile."
          icon={<Megaphone className="h-6 w-6" />}
          action={
            <button type="button" className="btn-primary" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Write your first post
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onEdit={openEdit}
              onDelete={remove}
              onOpenMedia={setLightbox}
            />
          ))}
        </div>
      )}

      <MediaLightbox entry={lightbox} onClose={() => setLightbox(null)} />

      <Modal
        open={composerOpen}
        onClose={resetComposer}
        title={editing ? "Edit post" : "Create a post"}
        subtitle={selected?.restaurant_name}
        icon={<Megaphone className="h-4 w-4" />}
        size="lg"
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <Field
            label="What's new?"
            htmlFor="post-body"
            hint={`${body.length}/${MAX_BODY} characters.`}
          >
            <Input
              as="textarea"
              id="post-body"
              rows={4}
              maxLength={MAX_BODY}
              placeholder="Today's special: beef tehari with borhani…"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </Field>

          {editing && keptMedia.length > 0 && (
            <div>
              <span className="label">Attached media</span>
              <div className="grid grid-cols-3 gap-2">
                {keptMedia.map((entry) => (
                  <div
                    key={entry._id}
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
                        alt={entry.original_name || "Attachment"}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setRemoved((current) => [...current, entry._id])}
                      className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white hover:bg-rose-600"
                      aria-label="Remove attachment"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Removed attachments are deleted from the server when you save.
              </p>
            </div>
          )}

          <MediaPicker
            label={editing ? "Add more photos or videos" : "Photos and videos"}
            files={files}
            onChange={pickMedia}
            maxFiles={Math.max(MAX_MEDIA - keptMedia.length, 0)}
            hint={`Up to ${MAX_MEDIA} attachments. JPG, PNG, WebP or GIF up to 5 MB; MP4 or WebM up to 25 MB.`}
          />

          {removed.length > 0 && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {removed.length} attachment{removed.length > 1 ? "s" : ""} will be deleted on save.
            </p>
          )}

          {progress !== null && (
            <div aria-live="polite">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>{progress < 100 ? "Uploading media…" : "Processing on the server…"}</span>
                <span>{progress}%</span>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={resetComposer} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              <Send className="h-4 w-4" />
              {busy ? (progress !== null ? `Uploading ${progress}%` : "Saving…") : editing ? "Save changes" : "Publish post"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}