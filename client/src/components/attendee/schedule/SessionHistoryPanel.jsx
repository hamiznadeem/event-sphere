import FormField from "../../common/FormField.jsx";
import { FiCalendar, FiCheckCircle, FiClock, FiGrid } from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import Pagination from "../../common/Pagination.jsx";
import Select from "../../common/Select.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import { getApiError } from "../../../services/api.js";
import {
  cancelMySessionRegistration,
  listMySessionRegistrations,
} from "../../../services/attendeeRegistrationService.js";
import { formatDate, sessionRange } from "../../../utils/dateFormat.js";

export default function SessionHistoryPanel({ expos }) {
  const [expoId, setExpoId] = useState("");
  const [status, setStatus] = useState("");
  const [timing, setTiming] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    listMySessionRegistrations({
      page,
      limit: 10,
      sort: "startTimeAsc",
      ...(expoId ? { expoId } : {}),
      ...(status ? { status } : {}),
      ...(timing ? { timing } : {}),
    })
      .then((value) => {
        if (active) {
          setResult({ ...value, retrievedAt: Date.now() });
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
  }, [page, expoId, status, timing, retry]);

  function changeFilter(setter, value) {
    setPage(1);
    setLoading(true);
    setter(value);
  }

  async function cancelRegistration() {
    if (!selected) return;
    setPending(true);
    setError("");
    try {
      await cancelMySessionRegistration(selected.id);
      setNotice("Session registration cancelled.");
      setSelected(null);
      setLoading(true);
      setRetry((value) => value + 1);
    } catch (failure) {
      setError(getApiError(failure).message);
      setSelected(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5" aria-label="Session registration history">
      <div className="min-w-0 rounded-[28px] bg-surface p-4 sm:p-6 wrap-anywhere">
        <div className="account-form grid gap-4 md:grid-cols-3">
          <FormField label="Expo" id="agenda-expo" labelIcon={FiGrid}>
            <Select
              className="rounded-full!"
              value={expoId}
              onChange={(event) => changeFilter(setExpoId, event.target.value)}
              options={[{ value: "", label: "All Expos" }, ...expos]}
            />
          </FormField>
          <FormField
            label="Status"
            id="agenda-status"
            labelIcon={FiCheckCircle}
          >
            <Select
              className="rounded-full!"
              value={status}
              onChange={(event) => changeFilter(setStatus, event.target.value)}
              options={[
                { value: "", label: "All statuses" },
                { value: "registered", label: "Registered" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
          </FormField>
          <FormField label="Timing" id="agenda-timing" labelIcon={FiClock}>
            <Select
              className="rounded-full!"
              value={timing}
              onChange={(event) => changeFilter(setTiming, event.target.value)}
              options={[
                { value: "", label: "All times" },
                { value: "upcoming", label: "Upcoming" },
                { value: "ongoing", label: "Ongoing" },
                { value: "ended", label: "Ended" },
              ]}
            />
          </FormField>
        </div>
      </div>
      {notice && (
        <p
          role="status"
          className="rounded-2xl bg-success-soft px-4 py-3 text-sm text-success"
        >
          {notice}
        </p>
      )}
      {loading ? (
        <Loader label="Loading session registrations" />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setRetry((value) => value + 1);
          }}
        />
      ) : result?.registrations?.length ? (
        <>
          <div className="space-y-3">
            {result.registrations.map((registration) => {
              const session = registration.sessionDetails;
              const expo = registration.expoDetails;
              const timezone = expo?.timezone || "UTC";
              const isPublic =
                expo?.status === "published" &&
                new Date(expo.endDate).getTime() > result.retrievedAt &&
                session?.status === "published" &&
                session.timing !== "ended";
              const canCheckFeedback =
                registration.status === "registered" &&
                ["published", "completed"].includes(expo?.status) &&
                ["published", "completed"].includes(session?.status) &&
                session.timing === "ended";
              return (
                <article
                  key={registration.id}
                  className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_auto] min-w-0 rounded-[28px] bg-surface p-4 sm:p-6 wrap-anywhere"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-secondary">
                      {registration.expoDetails?.title || "Unavailable Expo"}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-ink">
                      {session?.title || "Unavailable session"}
                    </h3>
                    {session?.startTime && (
                      <p className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-[var(--tile-blue)] px-3 py-2 text-sm font-medium text-[var(--tile-text)]">
                        <FiCalendar className="shrink-0" aria-hidden="true" />
                        {formatDate(session.startTime, timezone)} ·{" "}
                        {sessionRange(session, timezone)} · {timezone}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status={registration.status} />
                    {isPublic && (
                      <Link
                        className="inline-flex min-h-10 items-center rounded-full bg-action px-4 text-sm font-semibold text-action-text hover:opacity-90"
                        to={`/expos/${registration.expo}/schedule/${registration.session}`}
                      >
                        View session
                      </Link>
                    )}
                    {canCheckFeedback && (
                      <Link
                        className="inline-flex min-h-10 items-center rounded-full bg-action px-4 text-sm font-semibold text-action-text hover:opacity-90"
                        to={`/attendee/feedback?expoId=${registration.expo}&feedbackType=session&sessionId=${registration.session}`}
                      >
                        Leave session feedback
                      </Link>
                    )}
                    {registration.status === "registered" &&
                      session?.timing === "upcoming" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-full! min-h-10!"
                          onClick={() => setSelected(registration)}
                        >
                          Cancel place
                        </Button>
                      )}
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination
            page={result.pagination?.currentPage || page}
            totalPages={result.pagination?.totalPages || 0}
            onPageChange={(value) => {
              setPage(value);
              setLoading(true);
            }}
          />
        </>
      ) : (
        <EmptyState
          title="No session registrations found"
          description="Your registered and cancelled sessions will appear here."
        />
      )}
      <ConfirmDialog
        open={Boolean(selected)}
        title="Cancel session registration?"
        description="Your place in this session will be released. You can register again only if a place is available and registration is still open."
        confirmLabel="Cancel registration"
        destructive
        pending={pending}
        onCancel={() => setSelected(null)}
        onConfirm={cancelRegistration}
      />
    </section>
  );
}
