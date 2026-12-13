import FormField from "../../components/common/FormField.jsx";
import {
  FiArrowLeft,
  FiCalendar,
  FiMic,
  FiUsers,
  FiFilter,
  FiPlus,
  FiArrowUpRight,
  FiMapPin,
  FiClock,
} from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import Input from "../../components/common/Input.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import Select from "../../components/common/Select.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import SpeakerManager from "../../components/admin/schedule/SpeakerManager.jsx";
import ExpoRegistrationPanel from "../../components/admin/schedule/ExpoRegistrationPanel.jsx";
import { sessionRange } from "../../utils/dateFormat.js";
import { getSchedule } from "../../services/adminScheduleService.js";
import { getExpo } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";

import { useExpoLive, scheduleEvents } from "../../hooks/useExpoLive.js";

export default function SchedulePage() {
  const { expoId } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const [expo, setExpo] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const tab = ["speakers", "attendees"].includes(params.get("tab"))
    ? params.get("tab")
    : "agenda";
  const changeTab = (value) =>
    setParams(value === "agenda" ? {} : { tab: value });
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [liveRefresh, setLiveRefresh] = useState(0);
  useExpoLive(expoId, () => setLiveRefresh((value) => value + 1), {
    events: scheduleEvents,
  });
  useEffect(() => {
    let live = true;
    Promise.all([
      getExpo(expoId),
      getSchedule(expoId, {
        status: status || undefined,
        date: date || undefined,
      }),
    ])
      .then(([expoResult, scheduleResult]) => {
        if (live) {
          setExpo(expoResult);
          setSchedule(scheduleResult);
          setError("");
        }
      })
      .catch((failure) => {
        if (live) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [expoId, status, date, liveRefresh]);
  if (loading) return <Loader label="Loading Expo schedule" />;
  if (error)
    return (
      <Alert tone="error" title="Schedule unavailable">
        {error}
      </Alert>
    );
  if (expo?.createdBy !== user?.id)
    return (
      <Alert tone="error" title="Creator access required">
        Only the Expo creator can manage this schedule.
      </Alert>
    );
  const days = schedule?.schedule || [];
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <Link
        to={`/admin/expos/${expoId}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" />
        Back to Expo
      </Link>
      <PageHeader
        title={`${expo.title} schedule`}
        description={`Times shown in ${schedule.timezone}.`}
      />
      <div className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-3 max-sm:[&_button]:flex-col max-sm:[&_button]:rounded-2xl! max-sm:[&_button]:py-2 max-sm:[&_button]:px-1! max-sm:[&_button]:text-xs!">
        <Button
          aria-pressed={tab === "agenda"}
          leadingIcon={<FiCalendar aria-hidden="true" />}
          variant={tab === "agenda" ? "primary" : "outline"}
          onClick={() => changeTab("agenda")}
        >
          Agenda
        </Button>
        <Button
          aria-pressed={tab === "speakers"}
          leadingIcon={<FiMic aria-hidden="true" />}
          variant={tab === "speakers" ? "primary" : "outline"}
          onClick={() => changeTab("speakers")}
        >
          Speakers
        </Button>
        <Button
          aria-pressed={tab === "attendees"}
          leadingIcon={<FiUsers aria-hidden="true" />}
          variant={tab === "attendees" ? "primary" : "outline"}
          onClick={() => changeTab("attendees")}
        >
          Attendees
        </Button>
      </div>
      {tab === "speakers" ? (
        <SpeakerManager />
      ) : tab === "attendees" ? (
        <ExpoRegistrationPanel expoId={expoId} timezone={expo.timezone} />
      ) : (
        <>
          <div className="account-form grid items-end gap-4 rounded-[28px] bg-surface p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] [&>div]:min-w-0">
            <FormField
              id="agenda-date"
              label="Expo date"
              labelIcon={FiCalendar}
            >
              <Input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </FormField>
            <FormField
              id="agenda-status"
              label="Session status"
              labelIcon={FiFilter}
            >
              <Select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                options={[
                  { value: "", label: "All statuses" },
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Published" },
                  { value: "completed", label: "Completed" },
                  { value: "cancelled", label: "Cancelled" },
                ]}
              />
            </FormField>
            <Link
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90 sm:col-span-2 lg:col-span-1"
              to={`/admin/expos/${expoId}/schedule/new`}
            >
              <FiPlus aria-hidden="true" />
              Create session
            </Link>
          </div>
          {days.length ? (
            days.map((day) => (
              <section key={day.date} className="space-y-3">
                <h2 className="flex items-center gap-3 pt-2 text-xl font-semibold tracking-tight">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                    <FiCalendar aria-hidden="true" />
                  </span>
                  {new Date(day.date + "T00:00:00Z").toLocaleDateString(
                    "en-GB",
                    {
                      weekday: "short",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    },
                  )}
                </h2>
                {day.sessions.map((session) => (
                  <article
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-surface p-5"
                  >
                    <div className="min-w-0 flex-1 basis-72 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold tracking-tight">
                          {session.title}
                        </h3>
                        <StatusBadge status={session.status} />
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-secondary">
                        <span className="inline-flex items-center gap-2">
                          <FiClock aria-hidden="true" />
                          {sessionRange(session, schedule.timezone)}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <FiMapPin className="shrink-0" aria-hidden="true" />
                          {session.venue}
                        </span>
                      </div>
                      <p className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
                        <FiMic aria-hidden="true" />
                        <span className="capitalize">
                          {session.sessionType}
                        </span>{" "}
                        ·{" "}
                        {session.speakers
                          ?.map((speaker) => speaker.name)
                          .join(", ") || "No speakers assigned"}
                      </p>
                    </div>
                    <Link
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface-soft px-4 text-sm font-semibold hover:bg-action hover:text-action-text"
                      to={`/admin/expos/${expoId}/schedule/${session.id}/edit`}
                    >
                      Manage <FiArrowUpRight aria-hidden="true" />
                    </Link>
                  </article>
                ))}
              </section>
            ))
          ) : (
            <EmptyState
              title="No sessions found"
              description="Create a session or change the filters."
            />
          )}
        </>
      )}
    </div>
  );
}
