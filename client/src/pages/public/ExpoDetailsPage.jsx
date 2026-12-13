import { useExpoTiming } from "../../hooks/useExpoTiming.js";
import { useParams, Link } from "react-router-dom";
import { useState } from "react";
import PageMeta from "../../components/common/PageMeta.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ExpoNavigation from "../../components/expo/ExpoNavigation.jsx";
import ExpoImage from "../../components/expo/ExpoImage.jsx";
import RegistrationPanel from "../../components/expo/RegistrationPanel.jsx";
import {
  CatalogState,
  Unavailable,
} from "../../components/expo/PublicStates.jsx";
import SessionCard from "../../components/session/SessionCard.jsx";
import {
  getDiscoverableExpo,
  isPublicId,
  listExpoExhibitors,
  listExpoSessions,
} from "../../services/attendeeDiscoveryService.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { allExpoEvents, useExpoLive } from "../../hooks/useExpoLive.js";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import Avatar from "../../components/common/Avatar.jsx";
import {
  FiArrowUpRight,
  FiCalendar,
  FiClock,
  FiMap,
  FiMapPin,
  FiChevronRight,
} from "react-icons/fi";
import { formatDate, formatTime } from "../../utils/dateFormat.js";

export default function ExpoDetailsPage() {
  const { expoId } = useParams();
  const validId = isPublicId(expoId);
  const [revision, setRevision] = useState(0);
  const result = usePublicResource(validId ? expoId : null, () =>
    getDiscoverableExpo(expoId),
  );
  useExpoLive(
    validId ? expoId : null,
    () => {
      result.reload();
      setRevision((value) => value + 1);
    },
    {
      events: allExpoEvents,
    },
  );
  if (!validId || result.error?.response?.status === 404)
    return <Unavailable />;
  return (
    <CatalogState
      isLoading={result.isLoading}
      error={result.error}
      onRetry={result.reload}
    >
      {result.data && (
        <ExpoOverview key={expoId} expo={result.data} revision={revision} />
      )}
    </CatalogState>
  );
}

function ExpoOverview({ expo, revision }) {
  const expoId = expo.id;
  const timing = useExpoTiming(expo);
  const exhibitors = usePublicResource(`${expoId}:${revision}`, () =>
    listExpoExhibitors(expoId, { limit: 3 }),
  );
  const sessions = usePublicResource(`${expoId}:${revision}`, () =>
    listExpoSessions(expoId, { limit: 2 }),
  );

  const base = "/expos/" + expoId;
  const start = formatDate(expo.startDate, expo.timezone);
  const end = formatDate(expo.endDate, expo.timezone);
  const startTime = formatTime(expo.startDate, expo.timezone);
  const endTime = formatTime(expo.endDate, expo.timezone);
  return (
    <div className="mx-auto max-w-[1120px] space-y-6 wrap-anywhere">
      <PageMeta title={expo.title} description={expo.description} />
      <ExpoNavigation expo={expo} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-[44px]">
          {expo.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="rounded-full bg-[var(--tile-blue)] px-4 py-2 text-[var(--tile-text)]">
            {expo.theme}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 capitalize">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-[var(--es-chart-secondary)]"
            />
            {timing === "closed" ? "upcoming" : timing}
          </span>
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_clamp(310px,31%,370px)] lg:gap-6">
        <div className="min-w-0 space-y-6">
          <div className="rounded-[32px] bg-surface p-1.5">
            <ExpoImage
              src={expoImageUrl(expo.bannerImage)}
              alt={expo.title + " banner"}
              priority
              className="h-auto aspect-[16/10]! sm:aspect-[16/9]!"
            />
          </div>
          <section className="space-y-3 px-1">
            <h2 className="text-2xl font-semibold tracking-tight">
              About this Expo
            </h2>
            <p className="whitespace-pre-line leading-relaxed text-ink-secondary">
              {expo.description}
            </p>
          </section>
        </div>
        <div className="min-w-0 space-y-4 lg:row-span-2">
          <aside className="space-y-5 rounded-[28px] bg-surface p-5 sm:p-6">
            <h2 className="text-2xl font-semibold tracking-tight">
              Event details
            </h2>
            <dl className="space-y-5">
              <Detail icon={FiCalendar} tone="mint" label="Dates">
                {start === end ? start : start + " – " + end}
              </Detail>
              <Detail icon={FiClock} tone="lavender" label="Local time">
                {start === end
                  ? startTime + " – " + endTime
                  : "Starts at " + startTime + " · Ends at " + endTime}
                <span className="mt-1 block text-xs font-normal text-ink-secondary">
                  {expo.timezone}
                </span>
              </Detail>
              <Detail icon={FiMapPin} tone="lime" label="Venue">
                {expo.venue}
                <span className="mt-1 block text-sm font-normal text-ink-secondary">
                  {expo.address}
                  <br />
                  {expo.city}, {expo.country}
                </span>
              </Detail>
            </dl>
            <Link
              className="flex min-h-11 items-center gap-2 rounded-full bg-app px-4 text-sm font-semibold hover:bg-hover"
              to={base + "/floor-plan"}
            >
              <FiMap aria-hidden="true" size={17} />
              Explore the floor plan
              <FiArrowUpRight aria-hidden="true" className="ml-auto" />
            </Link>
          </aside>
          <RegistrationPanel
            timing={timing}
            expoId={expoId}
            expoTitle={expo.title}
            timezone={expo.timezone}
            registrationDeadline={expo.registrationDeadline}
            revision={revision}
          />
        </div>
        <section className="min-w-0 rounded-[28px] bg-surface p-5 sm:p-6">
          <SectionTitle
            title="Meet the exhibitors"
            to={base + "/exhibitors"}
            label="View full directory"
          />
          <CatalogState
            isLoading={exhibitors.isLoading}
            error={exhibitors.error}
            onRetry={exhibitors.reload}
          >
            <div className="divide-y divide-line">
              {exhibitors.data?.exhibitors.map((item) => (
                <Link
                  key={item.id}
                  to={base + "/exhibitors/" + item.id}
                  className="group flex items-center gap-3 py-3 last:pb-0"
                >
                  <Avatar
                    name={item.companyName}
                    src={expoImageUrl(item.logo)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold group-hover:text-accent">
                      {item.companyName}
                    </span>
                    <span className="text-sm text-ink-secondary">
                      {[item.industry, item.city].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <FiChevronRight
                    aria-hidden="true"
                    className="size-8 shrink-0 rounded-full bg-app p-2 group-hover:bg-action group-hover:text-action-text"
                  />
                </Link>
              ))}
            </div>
            {exhibitors.data?.exhibitors.length === 0 && (
              <p className="text-sm text-ink-secondary">
                No exhibitors have been published for this Expo yet.
              </p>
            )}
          </CatalogState>
        </section>
      </div>
      <section className="space-y-4 pt-2">
        <SectionTitle
          title="On the programme"
          to={base + "/schedule"}
          label="Full schedule"
        />
        <CatalogState
          isLoading={sessions.isLoading}
          error={sessions.error}
          onRetry={sessions.reload}
        >
          {sessions.data?.sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              timezone={expo.timezone}
            />
          ))}
          {sessions.data?.sessions.length === 0 && (
            <EmptyState
              title="No upcoming or ongoing sessions"
              description="Check the full programme for earlier sessions."
            />
          )}
        </CatalogState>
      </section>
    </div>
  );
}

function Detail({ icon: Icon, tone, label, children }) {
  return (
    <div className="relative pl-14">
      <dt className="mb-1 text-xs font-medium text-ink-muted">
        <span
          className="absolute top-0 left-0 grid size-11 place-items-center rounded-full text-[var(--tile-text)]"
          style={{ backgroundColor: "var(--tile-" + tone + ")" }}
        >
          <Icon size={19} aria-hidden="true" />
        </span>
        {label}
      </dt>
      <dd className="text-sm font-semibold">{children}</dd>
    </div>
  );
}
function SectionTitle({ title, label, to }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <Link
        to={to}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:text-accent"
      >
        {label}
        <FiArrowUpRight aria-hidden="true" size={16} />
      </Link>
    </div>
  );
}
