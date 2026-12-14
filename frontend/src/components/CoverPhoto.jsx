import { useCallback, useEffect, useRef, useState } from "react";
import { Move } from "lucide-react";
import { assetUrl } from "../services/api";

/*
 * Every restaurant cover uses this one aspect ratio. The saved framing is a
 * CSS object-position, so the crop the owner picks is the crop students see
 * only when both frames have the same shape; the size can differ.
 */
export const COVER_FRAME = "aspect-[3/1]";
export const DEFAULT_COVER_POSITION = "50% 50%";

/** "30% 70%" -> [30, 70]; anything unparsable falls back to centred. */
export function parsePosition(value) {
  const match = /^\s*(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\s*$/.exec(value || "");
  return match ? [Number(match[1]), Number(match[2])] : [50, 50];
}

export const formatPosition = ([x, y]) => `${Math.round(x * 10) / 10}% ${Math.round(y * 10) / 10}%`;

const clampPercent = (value) => Math.min(100, Math.max(0, value));

/**
 * How far the cover image overflows its frame on each axis, in pixels.
 * object-fit: cover scales the image until it fills the frame, so exactly one
 * axis usually overflows; that is the axis the owner can reposition along.
 */
function measureOverflow(frame, image) {
  if (!frame || !image?.naturalWidth || !image?.naturalHeight) return { x: 0, y: 0 };
  const { width, height } = frame.getBoundingClientRect();
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  return {
    x: Math.max(0, image.naturalWidth * scale - width),
    y: Math.max(0, image.naturalHeight * scale - height),
  };
}

/**
 * Cover image with optional Facebook-style repositioning. When `adjusting`,
 * the owner drags the photo inside the frame; each move reports a new
 * object-position through `onPositionChange`. `onAxesChange` says which axes
 * can move at all, so the caller can offer matching sliders.
 */
export default function CoverPhoto({
  src,
  alt,
  position,
  adjusting = false,
  onPositionChange,
  onAxesChange,
  className = "",
  children,
}) {
  const frameRef = useRef(null);
  const imageRef = useRef(null);
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const reportAxes = useCallback(() => {
    if (!onAxesChange) return;
    const overflow = measureOverflow(frameRef.current, imageRef.current);
    onAxesChange({ x: overflow.x > 1, y: overflow.y > 1 });
  }, [onAxesChange]);

  // The movable axis depends on the frame's rendered size, so re-measure on resize.
  useEffect(() => {
    if (!adjusting || !frameRef.current || typeof ResizeObserver === "undefined") return undefined;
    reportAxes();
    const observer = new ResizeObserver(reportAxes);
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, [adjusting, reportAxes]);

  const onPointerDown = (event) => {
    if (!adjusting) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      start: parsePosition(position),
      overflow: measureOverflow(frameRef.current, imageRef.current),
    };
    setDragging(true);
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!adjusting || !drag) return;
    const [startX, startY] = drag.start;
    // Dragging the photo down reveals more of its top, i.e. a smaller percentage.
    const next = [
      drag.overflow.x > 1 ? clampPercent(startX - ((event.clientX - drag.startX) / drag.overflow.x) * 100) : startX,
      drag.overflow.y > 1 ? clampPercent(startY - ((event.clientY - drag.startY) / drag.overflow.y) * 100) : startY,
    ];
    onPositionChange?.(formatPosition(next));
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div
      ref={frameRef}
      className={`relative w-full overflow-hidden bg-slate-100 ${COVER_FRAME} ${className}`}
    >
      {src ? (
        <img
          ref={imageRef}
          src={assetUrl(src)}
          alt={alt}
          draggable={false}
          onLoad={reportAxes}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={`h-full w-full select-none object-cover ${
            adjusting ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""
          }`}
          style={{
            objectPosition: position || DEFAULT_COVER_POSITION,
            touchAction: adjusting ? "none" : undefined,
          }}
        />
      ) : null}

      {adjusting && src && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
          <span
            className={`flex items-center gap-1.5 rounded-full bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition-opacity ${
              dragging ? "opacity-0" : "opacity-100"
            }`}
          >
            <Move className="h-3.5 w-3.5" /> Drag to reposition
          </span>
        </div>
      )}

      {children}
    </div>
  );
}
