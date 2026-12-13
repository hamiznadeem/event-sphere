import { FiArrowUpRight, FiMessageSquare, FiStar } from "react-icons/fi";
import { Link } from "react-router-dom";
import { formatDate } from "../../utils/dateFormat.js";
import { labelValue } from "../shared/participantHelp/HelpFields.jsx";
import StatusBadge from "../common/StatusBadge.jsx";

export default function HelpHistory({ kind, items }) {
  const feedback = kind === "feedback";
  if (!items.length) {
    return (
      <p className="rounded-2xl bg-surface-soft p-5 text-sm text-ink-secondary">
        {feedback
          ? "No feedback matches these filters."
          : "No tickets match these filters."}
      </p>
    );
  }

  return (
    <ul
      className="divide-y divide-line border-t border-line"
      aria-label={feedback ? "Your submitted feedback" : "Your support tickets"}
    >
      {items.map((item) => {
        const title = feedback
          ? item.sessionTitle ||
            item.exhibitorName ||
            item.expoTitle ||
            "Unavailable target"
          : item.subject;
        const date = feedback
          ? item.createdAt
          : item.lastReplyAt || item.updatedAt;
        return (
          <li key={item.id}>
            <Link
              to={`/attendee/${kind}/${item.id}`}
              className="group flex items-center gap-3 rounded-[20px] py-4 hover:bg-hover sm:px-3"
            >
              {feedback ? (
                <span className="flex shrink-0 flex-col items-center gap-1 rounded-2xl bg-[var(--tile-lime)] p-3 text-xs font-semibold text-[var(--tile-text)]">
                  <FiStar size={17} fill="currentColor" aria-hidden="true" />
                  {item.rating} / 5
                </span>
              ) : (
                <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-[var(--tile-lavender)] text-[var(--tile-text)] sm:grid">
                  <FiMessageSquare size={19} aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-secondary">
                  {feedback
                    ? labelValue(item.feedbackType || "expo")
                    : labelValue(item.category)}
                  <StatusBadge status={item.status} />
                </div>
                <h3 className="font-semibold tracking-tight">{title}</h3>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-secondary">
                  {feedback
                    ? item.feedbackType !== "expo" &&
                      item.expoTitle !== title &&
                      item.expoTitle
                    : item.ticketNumber}
                  {date && (
                    <time dateTime={date}>
                      {feedback ? "Submitted" : "Updated"} {formatDate(date)}
                    </time>
                  )}
                </p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-soft group-hover:bg-action group-hover:text-action-text">
                <span className="sr-only">
                  {feedback ? "View feedback" : "View ticket"}
                </span>
                <FiArrowUpRight aria-hidden="true" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
