import { useId, useRef, useState } from "react";
import { Film, ImagePlus, X } from "lucide-react";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/ogg"];

const MB = 1024 * 1024;

/** Whether a browser File is an accepted image or video attachment. */
export function mediaKind(file) {
  if (IMAGE_TYPES.includes(file.type)) return "image";
  if (VIDEO_TYPES.includes(file.type)) return "video";
  return null;
}

/**
 * Multi-file picker for post attachments. Mirrors the backend caps so a
 * rejected upload is caught before the request is sent.
 */
export default function MediaPicker({
  label = "Photos & videos",
  files = [],
  onChange,
  maxFiles = 6,
  maxImageMb = 5,
  maxVideoMb = 25,
  hint,
  disabled = false,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [error, setError] = useState("");

  const addFiles = (incoming) => {
    setError("");
    const next = [...files];

    for (const file of incoming) {
      const kind = mediaKind(file);
      if (!kind) {
        setError(`"${file.name}" is not a supported image or video.`);
        continue;
      }
      if (next.length >= maxFiles) {
        setError(`You can attach at most ${maxFiles} files to one post.`);
        break;
      }
      const capMb = kind === "video" ? maxVideoMb : maxImageMb;
      if (file.size > capMb * MB) {
        setError(`"${file.name}" is larger than the ${capMb} MB ${kind} limit.`);
        continue;
      }
      const duplicate = next.some(
        (item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified,
      );
      if (!duplicate) next.push(file);
    }

    onChange?.(next);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeAt = (index) => {
    setError("");
    onChange?.(files.filter((_, position) => position !== index));
  };

  return (
    <div>
      {label && <span className="label">{label}</span>}

      <div className="flex flex-wrap gap-3">
        {files.map((file, index) => {
          const isVideo = mediaKind(file) === "video";
          return (
            <div
              key={`${file.name}-${file.lastModified}-${index}`}
              className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
            >
              {isVideo ? (
                <div className="grid h-full w-full place-items-center text-slate-500">
                  <Film className="h-6 w-6" />
                </div>
              ) : (
                <img
                  src={URL.createObjectURL(file)}
                  alt={file.name}
                  className="h-full w-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => removeAt(index)}
                className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white transition hover:bg-rose-600"
                aria-label={`Remove ${file.name}`}
              >
                <X className="h-3 w-3" />
              </button>
              {isVideo && (
                <span className="absolute inset-x-0 bottom-0 truncate bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  video
                </span>
              )}
            </div>
          );
        })}

        {!disabled && files.length < maxFiles && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 transition hover:border-emerald-400 hover:text-emerald-600"
          >
            <span className="flex flex-col items-center gap-1">
              <ImagePlus className="h-5 w-5" />
              <span className="text-[11px] font-medium">Add media</span>
            </span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(",")}
        className="hidden"
        onChange={(event) => addFiles(Array.from(event.target.files || []))}
      />

      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
      ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                {hint || `Up to ${maxFiles} files — images ${maxImageMb} MB, videos ${maxVideoMb} MB.`}
              </p>
      )}
    </div>
  );
}