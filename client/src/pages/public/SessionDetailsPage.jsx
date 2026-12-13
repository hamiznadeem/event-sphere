import {
  FiArrowLeft,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiUsers,
} from "react-icons/fi";
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import ExpoNavigation from "../../components/expo/ExpoNavigation.jsx";
import RegistrationPanel from "../../components/expo/RegistrationPanel.jsx";
import {
  CatalogState,
  Unavailable,
} from "../../components/expo/PublicStates.jsx";
import SpeakerCard from "../../components/session/SpeakerCard.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import {
  expoEvents,
  scheduleEvents,
  useExpoLive,
} from "../../hooks/useExpoLive.js";
import {
  getDiscoverableExpo,
  getExpoSession,
  isPublicId,
} from "../../services/attendeeDiscoveryService.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { formatDate, sessionRange } from "../../utils/dateFormat.js";

const events = [...expoEvents, ...scheduleEvents];

export default function SessionDetailsPage() {
  const { expoId, sessionId } = useParams();
  const [revision, setRevision] = useState(0);
  const valid = isPublicId(expoId) && isPublicId(sessionId);
  const resource = usePublicResource(
    valid ? expoId + ":" + sessionId : null,
    async () => {
      const [expo, session] = await Promise.all([
        getDiscoverableExpo(expoId),
        getExpoSession(expoId, sessionId),
      ]);
      return { expo, session };
    },
  );
  const { expo, session } = resource.data || {};
  useExpoLive(
    valid ? expoId : null,
    () => {
      resource.reload();
      setRevision((previous) => previous + 1);
    },
    { events },
  );

  if (!valid || resource.error?.response?.status === 404)
    return <Unavailable title="Session unavailable" />;
  return (
    <CatalogState {...resource} onRetry={resource.reload}>
      {expo && session && (
        <div className="min-w-0 space-y-6 wrap-anywhere">
          <PageMeta title={session.title} description={session.description} />
          <ExpoNavigation expo={expo} />
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="min-w-0 space-y-5 rounded-[28px] bg-surface p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold capitalize">
                <span className="rounded-full bg-[var(--tile-lavender)] px-4 py-2 text-[var(--tile-text)]">
                  {session.sessionType}
                </span>
                <span className="rounded-full bg-surface-soft px-4 py-2">
                  {session.timing}
                </span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-[40px] sm:leading-tight">
                {session.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--tile-blue)] px-4 py-2.5 text-[var(--tile-text)]">
                  <FiCalendar aria-hidden="true" />
                  {formatDate(session.startTime, expo.timezone)}
                </span>
                <span className="inline-flex items-center gap-2 rounded-2xl bg-[var(--tile-mint)] px-4 py-2.5 text-[var(--tile-text)]">
                  <FiClock className="shrink-0" aria-hidden="true" />
                  {sessionRange(session, expo.timezone)} · {expo.timezone}
                </span>
              </div>
              <p className="flex items-center gap-2 text-ink-secondary">
                <FiMapPin className="shrink-0" aria-hidden="true" />
                {session.venue || "Venue to be announced"}
              </p>
              <div className="space-y-2 border-t border-line pt-5">
                <h2 className="text-xl font-semibold tracking-tight">
                  About this session
                </h2>
                <p className="whitespace-pre-line leading-relaxed text-ink-secondary">
                  {session.description}
                </p>
              </div>
            </section>
            <RegistrationPanel
              expoId={expoId}
              sessionId={sessionId}
              registrationRequired={session.registrationRequired}
              timezone={expo.timezone}
              revision={revision}
            />
          </div>
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <FiUsers aria-hidden="true" size={21} />
              Meet your speakers
            </h2>
            {session.speakers?.length ? (
              session.speakers.map((speaker) => (
                <SpeakerCard
                  key={speaker.id}
                  speaker={{
                    ...speaker,
                    profileImage: expoImageUrl(speaker.profileImage),
                  }}
                />
              ))
            ) : (
              <p className="text-ink-secondary">Speakers to be announced.</p>
            )}
          </section>
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-semibold hover:bg-hover"
            to={`/expos/${expoId}/schedule`}
          >
            <FiArrowLeft aria-hidden="true" />
            Back to schedule
          </Link>
        </div>
      )}
    </CatalogState>
  );
}
