const variants = {
  lavender: "bg-[var(--tile-lavender)] text-[var(--tile-text)]",
  neutral: "bg-surface text-ink",
  lime: "bg-[var(--tile-lime)] text-[var(--tile-text)]",
  mint: "bg-[var(--tile-mint)] text-[var(--tile-text)]",
  blue: "bg-[var(--tile-blue)] text-[var(--tile-text)]",
};
export default function DashboardStatCard({
  label,
  value,
  icon: Icon,
  description,
  compact = false,
  variant = "neutral",
}) {
  return (
    <div
      className={`rounded-[28px] ${compact ? "flex flex-col items-start gap-2 p-4 sm:p-5" : "p-5 sm:p-6"} ${variants[variant] || variants.neutral}`}
    >
      <div
        className={
          compact
            ? "flex w-full items-center justify-between gap-1"
            : "mb-5 flex items-center justify-between gap-3"
        }
      >
        <p className="text-sm font-semibold">{label}</p>
        {Icon && <Icon aria-hidden="true" size={23} />}
      </div>
      <p className="text-4xl font-semibold tabular-nums">{value ?? 0}</p>
      {description && (
        <p className={compact ? "text-xs" : "mt-3 text-sm"}>{description}</p>
      )}
    </div>
  );
}
