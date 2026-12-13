export default function FormSection({ title, icon: Icon, tone, children }) {
  return (
    <section className="min-w-0 space-y-5 rounded-[28px] bg-surface p-4 sm:p-6">
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-full text-[var(--tile-text)] ${tone}`}
        >
          <Icon aria-hidden="true" />
        </span>
        {title}
      </h2>
      <div className="account-form grid gap-4 sm:grid-cols-2 [&>div]:min-w-0">
        {children}
      </div>
    </section>
  );
}
