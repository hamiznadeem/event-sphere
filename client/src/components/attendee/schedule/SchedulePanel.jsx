import FormField from "../../common/FormField.jsx";
import { FiCalendar, FiClock, FiGrid, FiMapPin } from "react-icons/fi";
import Input from "../../common/Input.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../common/Button.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import Select from "../../common/Select.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import BookmarkButton from "../bookmark/BookmarkButton.jsx";
import { getApiError } from "../../../services/api.js";
import { getMySchedule } from "../../../services/attendeeScheduleService.js";
import { formatDate, sessionRange } from "../../../utils/dateFormat.js";

export default function SchedulePanel({ expos }) {
  const [expoId, setExpoId] = useState("");
  const [date, setDate] = useState("");
  const [timing, setTiming] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getMySchedule({
      ...(expoId ? { expoId } : {}),
      ...(date ? { date } : {}),
      ...(timing ? { timing } : {}),
    })
      .then((value) => {
        if (active) {
          setResult(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [expoId, date, timing, retry]);

  function changeFilter(setter, value) {
    setLoading(true);
    setter(value);
  }

  const timezone = result?.timezone || "UTC";
  const schedule = result?.schedule || [];
  return (
    <section className="space-y-5" aria-label="Registered sessions">
      <div className="min-w-0 rounded-[28px] bg-surface p-4 sm:p-6 wrap-anywhere">
        <div className="account-form grid items-end gap-4 md:grid-cols-3">
          <FormField label="Expo" id="agenda-expo" labelIcon={FiGrid}>
            <Select
              className="rounded-full!"
              value={expoId}
              onChange={(event) => changeFilter(setExpoId, event.target.value)}
              options={[{ value: "", label: "All Expos" }, ...expos]}
            />
          </FormField>
          <FormField
            label="Local date"
            id="agenda-local-date"
            labelIcon={FiCalendar}
          >
            <Input
              type="date"
              value={date}
              onChange={(event) => changeFilter(setDate, event.target.value)}
              className="min-w-0 rounded-full!"
            />
          </FormField>
          <FormField label="Timing" id="agenda-timing" labelIcon={FiClock}>
            <Select
              className="rounded-full!"
              value={timing}
              onChange={(event) => changeFilter(setTiming, event.target.value)}
              options={[
                { value: "", label: "All scheduled" },
                { value: "upcoming", label: "Upcoming" },
                { value: "ongoing", label: "Ongoing" },
              ]}
            />
          </FormField>
          {(date || expoId || timing) && (
            <Button
              variant="ghost"
              className="justify-self-start rounded-full! bg-surface-soft!"
              onClick={() => {
                setDate("");
                setExpoId("");
                setTiming("");
                setLoading(true);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
        <p className="mt-4 text-sm text-ink-secondary">
          Times shown in {timezone}. Sessions appear on their local start date.
          The default view covers the next 90 days.
        </p>
      </div>
      {loading ? (
        <Loader label="Loading personal schedule" />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setRetry((value) => value + 1);
          }}
        />
      ) : schedule.length ? (
        schedule.map((day) => (
          <div key={day.date} className="space-y-3">
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink">
              <FiCalendar aria-hidden="true" size={19} />
              {formatDate(`${day.date}T12:00:00Z`, "UTC")}
            </h2>
            <div className="space-y-3">
              {day.sessions.map((session) => (
                <article
                  key={session.registrationId}
                  className="grid items-center gap-4 rounded-[28px] bg-surface p-5 sm:p-6 lg:grid-cols-[auto_minmax(0,1fr)_auto] wrap-anywhere"
                >
                  <div className="flex w-fit items-center gap-2 rounded-full bg-[var(--tile-mint)] px-4 py-3 text-sm font-semibold tabular-nums text-[var(--tile-text)]">
                    <FiClock aria-hidden="true" />
                    {sessionRange(session, timezone)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink-secondary">
                          {session.expoTitle}
                        </p>
                        <h3 className="mt-1 text-xl tracking-tight font-semibold text-ink">
                          {session.title}
                        </h3>
                      </div>
                      <StatusBadge status={session.status} />
                    </div>
                    <p className="mt-2 flex items-center gap-2 text-sm text-ink-secondary">
                      <FiMapPin aria-hidden="true" className="shrink-0" />
                      {session.venue || "Venue to be announced"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      className="inline-flex min-h-10 items-center rounded-full bg-action px-4 text-sm font-semibold text-action-text hover:opacity-90"
                      to={`/attendee?expoId=${encodeURIComponent(session.expoId)}&sessionId=${encodeURIComponent(session.sessionId)}`}
                    >
                      View session
                    </Link>
                    <BookmarkButton
                      bookmarkType="session"
                      expoId={session.expoId}
                      sessionId={session.sessionId}
                    />
                  </div>
                </article>
              ))}
            </div>
          </div>
        ))
      ) : (
        <EmptyState
          title="No sessions in this view"
          description="Register for sessions in a published Expo, or adjust your filters. Bookmarks are saved separately and do not reserve a place."
          action={
            <Link
              className="inline-flex min-h-11 items-center rounded-full bg-action px-5 text-sm font-semibold text-action-text"
              to="/attendee?view=expos"
            >
              Explore Expos
            </Link>
          }
        />
      )}
    </section>
  );
}
