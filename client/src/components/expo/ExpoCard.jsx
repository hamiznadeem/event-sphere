import creative from "../../assets/images/expos/creative.webp";
import conference from "../../assets/images/expos/conference.webp";
import Avatar from "../common/Avatar.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import { listPublicSpeakers } from "../../services/attendeeDiscoveryService.js";
import { Link } from "react-router-dom";
import { FiArrowUpRight, FiMapPin } from "react-icons/fi";
import ExpoAvailability from "./ExpoAvailability.jsx";
import { useExpoTiming } from "../../hooks/useExpoTiming.js";
import ExpoImage from "./ExpoImage.jsx";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
function SpeakerStack({ id }) {
  const { data } = usePublicResource(id, () => listPublicSpeakers(id));
  return (
    <div className="flex -space-x-3" aria-hidden="true">
      {data?.speakers?.slice(0, 3).map((person) => (
        <Avatar
          key={person.id}
          size="sm"
          name={person.name}
          src={expoImageUrl(person.profileImage)}
        />
      ))}
    </div>
  );
}
export default function ExpoCard({
  expo,
  discovery = false,
  onOpen,
  heading: Heading = "h2",
}) {
  const timing = useExpoTiming(expo);
  const archiveCover = /design|art|creative/i.test(expo.theme || "")
    ? creative
    : conference;
  const actionClass =
    "text-left after:absolute after:inset-0 after:rounded-[32px] focus-visible:outline-none! focus-visible:after:ring-2 focus-visible:after:ring-accent";

  return (
    <article
      data-discovery={discovery || undefined}
      className="group relative flex min-w-0 flex-col rounded-[32px] bg-surface p-2"
    >
      <div className="relative">
        <ExpoImage
          src={expoImageUrl(expo.bannerImage)}
          fallback={timing === "ended" ? archiveCover : undefined}
          alt={`${expo.title} banner`}
          className="aspect-[5/4]! overflow-hidden"
        />
        <div className="absolute inset-x-3 top-3 flex flex-wrap gap-1.5 [&>span]:shadow-sm">
          <ExpoAvailability expo={expo} timing={timing} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-3 pt-4 pb-3 wrap-anywhere lg:px-4 lg:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <time
            dateTime={expo.startDate}
            className="text-sm font-semibold text-[var(--es-chart-secondary)]"
          >
            {formatDate(expo.startDate, expo.timezone)} ·{" "}
            {formatTime(expo.startDate, expo.timezone)}
          </time>
        </div>
        <Heading className="text-xl leading-tight font-semibold tracking-tight">
          {timing === "ended" ? (
            expo.title
          ) : onOpen ? (
            <button
              type="button"
              className={actionClass}
              onClick={() => onOpen(expo.id)}
              aria-label={`View ${expo.title} details`}
            >
              {expo.title}
            </button>
          ) : (
            <Link className={actionClass} to={`/expos/${expo.id}`}>
              {expo.title}
            </Link>
          )}
        </Heading>
        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          <div className="space-y-1 text-sm text-ink-secondary">
            <p className="flex items-center gap-1.5">
              {!discovery && (
                <FiMapPin className="shrink-0" aria-hidden="true" />
              )}
              {expo.city}, {expo.country}
            </p>
            {!discovery && (
              <p className="text-xs text-ink-muted">{expo.theme}</p>
            )}
          </div>
          {timing === "ended" ? null : discovery ? (
            <SpeakerStack id={expo.id} />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-app text-ink transition-colors group-hover:bg-action group-hover:text-action-text group-focus-within:bg-action group-focus-within:text-action-text">
              <FiArrowUpRight size={20} aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
