import { FiArrowUpRight, FiClock, FiUsers, FiMapPin } from "react-icons/fi";
import { Link } from "react-router-dom";
import { sessionRange } from "../../utils/dateFormat.js";
import StatusBadge from "../common/StatusBadge.jsx";
export default function SessionCard({ session, timezone, agenda = false }) {
  const active = session.status === "published" && session.timing !== "ended";
  return (
    <article
      className={
        agenda
          ? "grid gap-4 rounded-[28px] bg-surface p-5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6 sm:p-6"
          : "grid gap-5 rounded-[28px] bg-surface p-6 sm:grid-cols-[170px_1fr]"
      }
    >
      <div
        className={
          agenda
            ? "flex flex-wrap items-center gap-2 sm:flex-col sm:items-start sm:border-r sm:border-line sm:pr-3"
            : "space-y-2"
        }
      >
        <p
          className={
            agenda
              ? "inline-flex items-center gap-2 rounded-2xl bg-[var(--tile-mint)] px-3 py-2 text-sm font-semibold tabular-nums text-[var(--tile-text)]"
              : "font-semibold"
          }
        >
          {agenda && <FiClock className="shrink-0" aria-hidden="true" />}
          {sessionRange(session, timezone)}
        </p>
        <p className="text-xs text-ink-muted">{timezone}</p>
        <StatusBadge status={session.status} />
      </div>
      <div className="space-y-3">
        <h3 className="text-xl font-semibold">
          {active ? (
            <Link
              className={
                agenda
                  ? "group flex items-center justify-between gap-2 tracking-tight hover:text-accent"
                  : "hover:text-accent"
              }
              to={`/expos/${session.expo}/schedule/${session.id}`}
            >
              {session.title}
              {agenda && (
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-soft group-hover:bg-action group-hover:text-action-text">
                  <FiArrowUpRight size={19} aria-hidden="true" />
                </span>
              )}
            </Link>
          ) : (
            session.title
          )}
        </h3>
        <p className="text-sm text-ink-secondary">{session.description}</p>
        <p
          className={
            agenda ? "flex items-center gap-2 text-sm font-medium" : "text-sm"
          }
        >
          {agenda && <FiMapPin aria-hidden="true" className="shrink-0" />}
          {session.venue} ·{" "}
          {session.registrationRequired
            ? "Registration required"
            : "Open access"}
        </p>
        <p
          className={
            agenda
              ? "flex items-center gap-2 text-sm text-ink-secondary"
              : "text-sm text-ink-muted"
          }
        >
          {agenda && <FiUsers className="shrink-0" aria-hidden="true" />}
          {session.speakers.map((speaker) => speaker.name).join(", ") ||
            "Speakers to be announced"}
        </p>
        {!active && (
          <p className="text-sm text-ink-muted">
            Historical agenda entry; active session details are unavailable.
          </p>
        )}
      </div>
    </article>
  );
}
