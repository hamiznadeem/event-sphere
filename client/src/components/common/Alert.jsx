const tones = {
  info: "border-info bg-info-soft text-info",
  success: "border-success bg-success-soft text-success",
  warning: "border-warning bg-warning-soft text-warning",
  error: "border-error bg-error-soft text-error",
};

function Alert({ tone = "info", title, children, dynamic = false }) {
  return (
    <div
      role={dynamic && tone === "error" ? "alert" : undefined}
      aria-live={dynamic && tone !== "error" ? "polite" : undefined}
      className={`rounded-2xl border px-4 py-3 text-sm ${tones[tone] || tones.info}`}
    >
      {title && <p className="font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export default Alert;
