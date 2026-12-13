import { FiPlus } from "react-icons/fi";
import Button from "../../common/Button.jsx";

export default function RecordsHeader({
  title,
  icon: Icon,
  tone,
  count,
  limit,
  action,
  onAdd,
  children,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-surface p-5 sm:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-full text-[var(--tile-text)] ${tone}`}
        >
          <Icon size={22} aria-hidden="true" />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {title}
            </h2>
            <span className="rounded-full bg-app px-3 py-1 text-xs font-semibold tabular-nums text-ink-secondary">
              {count} / {limit}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-secondary">{children}</p>
        </div>
      </div>
      {onAdd && (
        <Button
          className="rounded-full! px-5! max-sm:w-full"
          leadingIcon={<FiPlus aria-hidden="true" size={18} />}
          onClick={onAdd}
          disabled={count >= limit}
        >
          {action}
        </Button>
      )}
    </div>
  );
}
