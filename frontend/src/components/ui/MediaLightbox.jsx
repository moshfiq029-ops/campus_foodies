import Modal from "../Modal";
import { assetUrl } from "../../services/api";

/** Full-size attachment viewer used by the profile and owner media gallery. */
export default function MediaLightbox({ entry, onClose }) {
  if (!entry) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={entry.original_name || (entry.type === "video" ? "Video" : "Photo")}
      size="xl"
    >
      {entry.type === "video" ? (
        <video src={assetUrl(entry.url)} controls autoPlay className="w-full rounded-xl bg-black" />
      ) : (
        <img
          src={assetUrl(entry.url)}
          alt={entry.original_name || "Attachment"}
          className="max-h-[70vh] w-full rounded-xl object-contain"
        />
      )}
    </Modal>
  );
}