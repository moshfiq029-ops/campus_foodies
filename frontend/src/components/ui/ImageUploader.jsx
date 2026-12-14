import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { assetUrl } from "../../services/api";

/**
 * Drag-free image picker with a live preview. Uploads stay optional so the
 * surrounding form can be submitted without an image.
 */
export default function ImageUploader({
  label = "Photo",
  value,
  onChange,
  hint = "JPG, PNG or WebP up to 5 MB",
  accept = "image/jpeg,image/png,image/webp,image/gif",
  previewClassName = "h-40 w-full",
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  const shown = preview || (typeof value === "string" ? assetUrl(value) : null);

  const handleFile = (file) => {
    setError("");
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("The image must be 5 MB or smaller.");
      return;
    }

    setPreview(URL.createObjectURL(file));
    onChange?.(file);
  };

  const clear = () => {
    setPreview(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
    onChange?.(null);
  };

  return (
    <div>
      {label && <span className="label">{label}</span>}

      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 transition hover:border-emerald-400 ${previewClassName}`}
      >
        {shown ? (
          <>
            <img src={shown} alt="Preview" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={clear}
              className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1.5 text-white transition hover:bg-rose-600"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-1.5 px-4 py-6 text-slate-500 transition hover:text-emerald-600"
          >
            <ImagePlus className="h-7 w-7" />
            <span className="text-sm font-medium">Choose an image</span>
            <span className="text-xs text-slate-400">or tap to browse</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => handleFile(event.target.files?.[0])}
      />

      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}

      {shown && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-2 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
        >
          Replace image
        </button>
      )}
    </div>
  );
}

/** Inline spinner label used inside submit buttons. */
export function SubmitSpinner({ loading, label }) {
  return loading ? (
    <>
      <Loader2 className="h-4 w-4 animate-spin" /> Working…
    </>
  ) : (
    label
  );
}