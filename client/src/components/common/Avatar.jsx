import { useState } from "react";

function Avatar({ src, name = "User", size = "md" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const dimension =
    size === "lg" ? "size-20 text-xl!" : size === "sm" ? "size-9" : "size-11";

  return src && src !== failedSrc ? (
    <img
      src={src}
      alt={name}
      onError={() => setFailedSrc(src)}
      className={`${dimension} rounded-full object-cover`}
    />
  ) : (
    <span
      role="img"
      aria-label={name}
      className={`${dimension} inline-flex items-center justify-center rounded-full bg-surface-soft text-sm font-semibold text-ink-secondary`}
    >
      {initials || "?"}
    </span>
  );
}

export default Avatar;
