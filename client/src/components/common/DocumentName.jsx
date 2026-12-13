import { FiChevronDown, FiFileText } from "react-icons/fi";

export default function DocumentName({ document }) {
  const name =
    document.originalName ||
    document.fileName ||
    document.name ||
    document.documentType ||
    "Business document";
  const extension = name.match(/\.(pdf|jpe?g|png)$/i)?.[1];
  const label = extension
    ? name.slice(0, -(extension.length + 1)) || name
    : name;
  return (
    <details className="group min-w-0 flex-1 rounded-2xl bg-surface-soft text-sm">
      <summary
        title={name}
        className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-2xl px-3 py-2 hover:bg-hover [&::-webkit-details-marker]:hidden"
      >
        <span
          aria-hidden="true"
          className="grid h-8 min-w-10 shrink-0 place-items-center rounded-xl bg-[var(--tile-blue)] px-1.5 text-xs font-bold text-[var(--tile-text)]"
        >
          {extension ? extension.toUpperCase() : <FiFileText size={17} />}
        </span>
        <span className="sr-only">Full file name: {name}</span>
        <span
          aria-hidden="true"
          className="min-w-0 flex-1 truncate font-medium group-open:hidden"
        >
          {label}
        </span>
        <span
          aria-hidden="true"
          className="hidden min-w-0 flex-1 font-medium group-open:block"
        >
          Full file name
        </span>
        <FiChevronDown
          aria-hidden="true"
          className="shrink-0 text-ink-secondary group-open:rotate-180"
          size={17}
        />
      </summary>
      <p className="select-text px-3 pb-3 text-ink-secondary wrap-anywhere">
        {name}
      </p>
    </details>
  );
}
