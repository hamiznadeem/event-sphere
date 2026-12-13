export default function AuthHeading({ title, children }) {
  return (
    <div className="mb-7 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
        Your EventSphere account
      </p>
      <h1 className="text-[28px] font-semibold leading-tight sm:text-[36px]">
        {title}
      </h1>
      <p className="text-ink-secondary">{children}</p>
    </div>
  );
}
