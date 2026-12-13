const tones = {
  ongoing: "bg-success-soft text-success",
  ended: "bg-surface-soft text-ink-secondary",
  full: "bg-warning-soft text-warning",
  active: "bg-success-soft text-success",
  inactive: "bg-surface-soft text-ink-secondary",
  approved: "bg-success-soft text-success",
  published: "bg-success-soft text-success",
  registered: "bg-success-soft text-success",
  resolved: "bg-success-soft text-success",
  completed: "bg-success-soft text-success",
  pending: "bg-warning-soft text-warning",
  in_progress: "bg-warning-soft text-warning",
  open: "bg-warning-soft text-warning",
  rejected: "bg-error-soft text-error",
  cancelled: "bg-error-soft text-error",
  withdrawn: "bg-surface-soft text-ink-secondary",
  closed: "bg-surface-soft text-ink-secondary",
  draft: "bg-surface-soft text-ink-secondary",
};

function StatusBadge({ status, label }) {
  const text = label || String(status || "Unknown").replaceAll("_", " ");
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${tones[status] || "bg-surface-soft text-ink-secondary"}`}
    >
      {text}
    </span>
  );
}

export default StatusBadge;
