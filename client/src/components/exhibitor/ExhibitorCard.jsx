import { FiMapPin, FiArrowUpRight } from "react-icons/fi";
import { Link } from "react-router-dom";
import Avatar from "../common/Avatar.jsx";
export default function ExhibitorCard({ exhibitor, expoId, onOpen }) {
  return (
    <article
      className={
        onOpen
          ? "space-y-4 rounded-[28px] bg-surface p-6"
          : "group relative flex min-w-0 flex-col items-start gap-3 rounded-[28px] bg-surface p-5 sm:p-6"
      }
    >
      <Avatar
        size={onOpen ? "md" : "lg"}
        name={exhibitor.companyName}
        src={exhibitor.logo}
      />
      {!onOpen && (
        <span className="absolute top-5 right-5 grid size-10 place-items-center rounded-full bg-[var(--tile-lime)] text-[var(--tile-text)] group-hover:bg-action group-hover:text-action-text">
          <FiArrowUpRight size={19} aria-hidden="true" />
        </span>
      )}
      <p
        className={
          onOpen
            ? "text-xs font-semibold uppercase tracking-wide text-ink-secondary"
            : "rounded-full bg-surface-soft px-3 py-1.5 text-xs font-semibold text-ink-secondary"
        }
      >
        {exhibitor.industry}
      </p>
      <h2 className="text-xl font-semibold">
        {onOpen ? (
          <button
            type="button"
            className="text-left hover:text-accent"
            onClick={() => onOpen(exhibitor.id)}
          >
            {exhibitor.companyName}
          </button>
        ) : (
          <Link
            className="tracking-tight after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:outline-2 focus-visible:after:outline-accent"
            to={`/expos/${expoId}/exhibitors/${exhibitor.id}`}
          >
            {exhibitor.companyName}
          </Link>
        )}
      </h2>
      <p
        className={
          onOpen
            ? "text-sm text-ink-secondary"
            : "line-clamp-3 text-sm leading-relaxed text-ink-secondary"
        }
      >
        {exhibitor.companyDescription}
      </p>
      <p
        className={
          onOpen
            ? "text-sm text-ink-muted"
            : "mt-auto flex w-full items-center gap-2 border-t border-line pt-3 text-sm text-ink-secondary"
        }
      >
        {!onOpen && <FiMapPin className="shrink-0" aria-hidden="true" />}
        {[exhibitor.city, exhibitor.country].filter(Boolean).join(", ")}
      </p>
    </article>
  );
}
