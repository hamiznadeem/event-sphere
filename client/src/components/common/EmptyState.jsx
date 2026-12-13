function EmptyState({ icon, title, description, action }) {
  return (
    <div className="rounded-[28px] border border-line bg-surface p-6 text-center sm:p-8">
      {icon && (
        <div
          aria-hidden="true"
          className="mx-auto mb-3 w-fit text-2xl text-ink-muted"
        >
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export default EmptyState;
