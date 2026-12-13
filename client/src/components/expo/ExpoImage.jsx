import { imageDescriptions } from "../../assets/images/expos/images.js";
import { useState } from "react";
import { FiImage } from "react-icons/fi";
// Local photos use stable aspect ratios; unavailable images keep the same layout.
export default function ExpoImage({
  src,
  fallback,
  alt,
  priority = false,
  className = "",
}) {
  const [failed, setFailed] = useState([]);
  const source = src && !failed.includes(src) ? src : fallback;
  return source && !failed.includes(source) ? (
    <img
      src={source}
      alt={imageDescriptions.get(source) || alt}
      width="1200"
      height="800"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      onError={() => setFailed((urls) => [...urls, source])}
      className={`aspect-[3/2] w-full rounded-[26px] object-cover ${className}`}
    />
  ) : (
    <div
      role="img"
      aria-label={`${alt}: image unavailable`}
      className={`flex aspect-[3/2] w-full flex-col items-center justify-center gap-3 rounded-[26px] bg-surface-soft p-6 text-center text-ink-muted ${className}`}
    >
      <FiImage size={36} aria-hidden="true" />
      <span className="text-sm">Photography pending</span>
      <span className="text-xs">Temporary image placeholder</span>
    </div>
  );
}
