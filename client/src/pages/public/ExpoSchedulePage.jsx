import { FiCalendar, FiClock, FiGlobe } from "react-icons/fi";
import { useState } from "react";
import { useParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Tabs from "../../components/common/Tabs.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import FormField from "../../components/common/FormField.jsx";
import Select from "../../components/common/Select.jsx";
import ExpoNavigation from "../../components/expo/ExpoNavigation.jsx";
import {
  CatalogState,
  Unavailable,
} from "../../components/expo/PublicStates.jsx";
import SessionCard from "../../components/session/SessionCard.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import {
  expoEvents,
  scheduleEvents,
  useExpoLive,
} from "../../hooks/useExpoLive.js";
import {
  getDiscoverableExpo,
  getExpoSchedule,
  isPublicId,
} from "../../services/attendeeDiscoveryService.js";
import { formatDate } from "../../utils/dateFormat.js";

const events = [...expoEvents, ...scheduleEvents];
const timingOptions = [
  { value: "", label: "All session times" },
  { value: "upcoming", label: "Upcoming" },
  { value: "ongoing", label: "Ongoing" },
  { value: "ended", label: "Ended" },
];
// The server already chose each calendar day in Expo time.
const formatScheduleDay = (date) => formatDate(date + "T12:00:00Z", "UTC");

export default function ExpoSchedulePage() {
  const { expoId } = useParams();
  if (!isPublicId(expoId)) return <Unavailable />;
  return <ExpoAgenda key={expoId} expoId={expoId} />;
}

function ExpoAgenda({ expoId }) {
  const [selected, setSelected] = useState("");
  const [timing, setTiming] = useState("");
  const expoState = usePublicResource(expoId, () =>
    getDiscoverableExpo(expoId),
  );
  const agenda = usePublicResource(expoId + ":" + timing, () =>
    getExpoSchedule(expoId, timing ? { timing } : undefined),
  );
  const expo = expoState.data;
  const days = agenda.data?.schedule || [];
  const timezone = agenda.data?.timezone || expo?.timezone;
  const day = days.find((item) => item.date === selected) || days[0];
  useExpoLive(
    expoId,
    () => {
      expoState.reload();
      agenda.reload();
    },
    { events },
  );

  if (expoState.error?.response?.status === 404) return <Unavailable />;
  return (
    <CatalogState {...expoState} onRetry={expoState.reload}>
      {expo && (
        <div className="min-w-0 space-y-6 wrap-anywhere">
          <PageMeta
            title={`Schedule · ${expo.title}`}
            description="Browse the published schedule and public speaker information."
          />
          <ExpoNavigation expo={expo} />
          <PageHeader title="Schedule & speakers" description={expo.title} />
          <div className="account-form grid items-center gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
                <FiGlobe aria-hidden="true" size={20} />
              </span>
              <div>
                <p className="font-semibold">
                  All times are shown in {timezone}.
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Overnight sessions appear on their local start date.
                </p>
              </div>
            </div>
            <FormField
              id="session-timing"
              label="Session timing"
              labelIcon={FiClock}
            >
              <Select
                className="rounded-full!"
                options={timingOptions}
                value={timing}
                onChange={(event) => {
                  setSelected("");
                  setTiming(event.target.value);
                }}
              />
            </FormField>
          </div>
          <CatalogState {...agenda} onRetry={agenda.reload}>
            {day ? (
              <>
                <Tabs
                  pills
                  label="Schedule days"
                  value={day.date}
                  onChange={setSelected}
                  items={days.map((item) => ({
                    value: item.date,
                    label: formatScheduleDay(item.date),
                    panelId: "schedule-panel",
                  }))}
                />
                <div
                  id="schedule-panel"
                  role="tabpanel"
                  aria-label={formatScheduleDay(day.date)}
                  className="space-y-4"
                >
                  <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">
                    <FiCalendar size={19} aria-hidden="true" />
                    {formatScheduleDay(day.date)}
                    <span className="text-sm font-medium text-ink-secondary">
                      {day.sessions.length}{" "}
                      {day.sessions.length === 1 ? "session" : "sessions"}
                    </span>
                  </h2>
                  {day.sessions.map((session) => (
                    <SessionCard
                      agenda
                      key={session.id}
                      session={session}
                      timezone={timezone}
                    />
                  ))}
                </div>
              </>
            ) : (
              <EmptyState
                title={
                  timing
                    ? "No sessions match this timing"
                    : "Programme coming soon"
                }
                description={
                  timing
                    ? "Choose another timing to see more of the schedule."
                    : "No public sessions have been published for this Expo."
                }
              />
            )}
          </CatalogState>
        </div>
      )}
    </CatalogState>
  );
}
