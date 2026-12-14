import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ImagePlus, Images, Info, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Modal from "../../components/Modal";
import { EmptyState, ErrorState, LoadingState } from "../../components/States";
import { Field, FormError } from "../../components/ui/Form";
import ImageUploader from "../../components/ui/ImageUploader";
import OutletSelect from "../../components/ui/OutletSelect";
import useOwnedOutlets from "../../hooks/useOwnedOutlets";
import { photoApi } from "../../services/endpoints";
import { assetUrl } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { useAuth } from "../../context/AuthContext";
import { formatDateTime } from "../../utils/format";

export default function OwnerPhotos() {
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const { restaurants, selected, selectedId, setSelectedId, loading: outletsLoading, error: outletError, reload } =
    useOwnedOutlets();

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadPhotos = useCallback(async () => {
    if (!selectedId) {
      setPhotos([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setPhotos(await photoApi.list(selectedId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  const closeUploader = () => {
    setUploadOpen(false);
    setFile(null);
    setCaption("");
    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file) {
      setFormError("Choose an image before uploading.");
      return;
    }
    setFormError("");
    setBusy(true);
    try {
      await photoApi.upload(selectedId, { photo: file, caption: caption.trim() });
      toast.success("Photo uploaded to the gallery.");
      closeUploader();
      await loadPhotos();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photo) => {
    const ok = await confirm({
      title: "Delete this photo?",
      message: "It is removed from the public gallery and the file is deleted from the server.",
      confirmLabel: "Delete photo",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await photoApi.remove(photo._id);
      toast.success("Photo deleted.");
      await loadPhotos();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const mine = photos.filter((photo) => String(photo.uploaded_by?._id) === String(user?._id));

  if (outletError) return <ErrorState message={outletError} onRetry={reload} />;

  if (!outletsLoading && restaurants.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Food gallery" icon={<Images className="h-5 w-5" />} />
        <EmptyState
          title="Register an outlet first"
          description="Gallery photos belong to an outlet profile."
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

  const notApproved = selected && selected.approval_status !== "approved";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Food gallery"
        subtitle="Real photos of your kitchen and dishes build the most trust with students."
        icon={<Images className="h-5 w-5" />}
        actions={
          <>
            <OutletSelect
              restaurants={restaurants}
              value={selectedId}
              onChange={setSelectedId}
              className="hidden sm:flex"
            />
            <button
              type="button"
              className="btn-primary"
              onClick={() => setUploadOpen(true)}
              disabled={Boolean(notApproved)}
              title={notApproved ? "Photos can only be uploaded to an approved outlet." : undefined}
            >
              <ImagePlus className="h-4 w-4" /> Upload photo
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Photos in gallery" value={photos.length} icon={<Images className="h-5 w-5" />} />
        <StatCard
          label="Uploaded by me"
          value={mine.length}
          icon={<ImagePlus className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Outlet status"
          value={selected?.approval_status || "—"}
          icon={<Images className="h-5 w-5" />}
          tone={selected?.approval_status === "approved" ? "emerald" : "amber"}
        />
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
        <div className="text-sm text-sky-900">
          <p className="font-semibold">How the public gallery works</p>
          <p className="mt-0.5 text-sky-800">
            This list shows only the photos students can already see. Any new upload starts hidden until a
            university admin approves it, and you can always delete a photo you uploaded.
            {notApproved
              ? " Photos cannot be added until your outlet is approved."
              : ""}
          </p>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadPhotos} />
      ) : loading || outletsLoading ? (
        <div className="card">
          <LoadingState label="Loading gallery…" rows={3} />
        </div>
      ) : photos.length === 0 ? (
        <EmptyState
          title="No approved photos yet"
          description={
            notApproved
              ? "Once a university admin approves your outlet you can start uploading photos."
              : "Upload a photo of your kitchen or a signature dish. An admin approves it before students see it."
          }
          icon={<Images className="h-6 w-6" />}
          action={
            !notApproved ? (
              <button type="button" className="btn-primary" onClick={() => setUploadOpen(true)}>
                <ImagePlus className="h-4 w-4" /> Upload the first photo
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo) => (
            <figure
              key={photo._id}
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <img
                src={assetUrl(photo.file_url)}
                alt={photo.caption || "Outlet photo"}
                className="h-40 w-full object-cover"
                loading="lazy"
              />
              <figcaption className="px-3 py-2.5">
                <p className="truncate text-xs font-medium text-slate-700">
                  {photo.caption || "Untitled photo"}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                  {photo.uploaded_by?.full_name || "—"} • {formatDateTime(photo.createdAt)}
                </p>
              </figcaption>

              {String(photo.uploaded_by?._id) === String(user?._id) && (
                <button
                  type="button"
                  onClick={() => remove(photo)}
                  className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1.5 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:bg-rose-600"
                  aria-label="Delete photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </figure>
          ))}
        </div>
      )}

      <Modal
        open={uploadOpen}
        onClose={closeUploader}
        title="Upload a gallery photo"
        subtitle={selected?.restaurant_name}
        icon={<ImagePlus className="h-4 w-4" />}
      >
        <form onSubmit={submit} className="space-y-4">
          <FormError message={formError} />

          <ImageUploader
            label="Photo"
            value={file}
            onChange={setFile}
            hint="JPG, PNG, WebP or GIF up to 5 MB."
            previewClassName="h-48 w-full"
          />

          <Field label="Caption" htmlFor="photo-caption" hint="Optional, up to 200 characters.">
            <input
              id="photo-caption"
              className="input"
              maxLength={200}
              placeholder="Our open kitchen during the lunch rush"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
          </Field>

          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            An admin reviews new photos before they appear on your public profile.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-outline" onClick={closeUploader}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy || !file}>
              {busy ? "Uploading…" : "Upload photo"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}