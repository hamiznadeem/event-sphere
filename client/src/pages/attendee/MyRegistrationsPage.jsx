import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FiCalendar,
  FiMapPin,
  FiCompass,
  FiClock,
  FiCheckCircle,
  FiList,
  FiArrowUpRight,
  FiEdit3,
  FiSearch,
} from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import EntryPass from "../../components/attendee/registration/EntryPass.jsx";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import Modal from "../../components/common/Modal.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import Select from "../../components/common/Select.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import { getApiError } from "../../services/api.js";
import {
  cancelMyEventRegistration,
  getMyEventRegistration,
  listMyEventRegistrations,
} from "../../services/attendeeRegistrationService.js";
import { formatDate } from "../../utils/dateFormat.js";

const validStatuses = ["registered", "cancelled"];
const validTimings = ["upcoming", "ongoing", "ended"];
const validSorts = ["newest", "oldest"];

export default function MyRegistrationsPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const status = validStatuses.includes(params.get("status"))
    ? params.get("status")
    : "";
  const timing = validTimings.includes(params.get("timing"))
    ? params.get("timing")
    : "";
  const sort = validSorts.includes(params.get("sort"))
    ? params.get("sort")
    : "newest";
  const search = params.get("search") || "";
  const [draftSearch, setDraftSearch] = useState(search);
  const [result, setResult] = useState(null);
  const detailsRef = useRef(null);
  const opener = useRef(null);
  const registrationId = params.get("registrationId");
  const invalidLink =
    registrationId && !/^[a-z0-9]{1,24}$/i.test(registrationId);
  const [details, setDetails] = useState(null);
  const [retryDetails, setRetryDetails] = useState(0);
  const detailsLoading = registrationId && details?.id !== registrationId;
  const selected = registrationId && !detailsLoading ? details.record : null;
  const [loadedFor, setLoadedFor] = useState("");
  const [pending, setPending] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const requestKey = `${page}:${status}:${timing}:${sort}:${search}:${refresh}`;
  const loading = loadedFor !== requestKey;

  useEffect(() => {
    let active = true;
    listMyEventRegistrations({
      page,
      limit: 8,
      sort,
      ...(status && { status }),
      ...(timing && { timing }),
      ...(search && { search }),
    })
      .then((data) => {
        if (!active) return;
        setResult(data);
        setError("");
      })
      .catch((failure) => active && setError(getApiError(failure).message))
      .finally(() => active && setLoadedFor(requestKey));
    return () => {
      active = false;
    };
  }, [page, status, timing, sort, search, refresh, requestKey]);

  function changeFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    setParams(next);
  }

  useEffect(() => {
    if (selected && !detailsLoading && !cancelOpen) detailsRef.current?.focus();
  }, [selected, detailsLoading, cancelOpen]);

  useEffect(() => {
    if (!registrationId || invalidLink) return;
    let active = true;
    getMyEventRegistration(registrationId)
      .then((record) => {
        if (active) setDetails({ id: registrationId, record });
      })
      .catch((failure) => {
        if (active)
          setDetails({
            id: registrationId,
            error: getApiError(failure).message,
          });
      });
    return () => {
      active = false;
    };
  }, [registrationId, invalidLink, retryDetails]);

  function showDetails(id, button) {
    if (id === registrationId) {
      if (details?.error) {
        setDetails(null);
        setRetryDetails((value) => value + 1);
      } else detailsRef.current?.focus();
      return;
    }
    if (button) opener.current = button;
    else opener.current?.focus();
    setDetails(null);
    setDetailError("");
    const next = new URLSearchParams(params);
    if (id) next.set("registrationId", id);
    else next.delete("registrationId");
    setParams(next, { replace: true, preventScrollReset: true });
  }

  async function cancelRegistration() {
    if (!selected || pending) return;
    const trimmed = reason.trim();
    if (trimmed && (trimmed.length < 2 || trimmed.length > 500)) {
      setDetailError("Reason must be 2 to 500 characters, or leave it blank.");
      return;
    }
    setPending(true);
    setDetailError("");
    try {
      const updated = await cancelMyEventRegistration(selected.id, trimmed);
      setDetails({ id: registrationId, record: updated });
      setCancelOpen(false);
      setReason("");
      setNotice(
        "Expo registration cancelled. Linked session bookings were cancelled too.",
      );
      setRefresh((value) => value + 1);
    } catch (failure) {
      setDetailError(getApiError(failure, ["reason"]).message);
      setRefresh((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-6">
      <PageMeta
        title="My Expo registrations"
        description="Review and manage your Expo registrations"
      />
      <PageHeader
        title="My registrations"
        description="Your Expo plans, booking history and registration details."
        action={
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 hover:opacity-90 text-sm font-semibold text-action-text"
            to="/attendee?view=expos"
          >
            <FiCompass aria-hidden="true" /> Explore Expos
          </Link>
        }
      />
      {notice && (
        <Alert tone="success" dynamic>
          {notice}
        </Alert>
      )}
      {error && (
        <ErrorState
          title="Could not load registrations"
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      )}
      <form
        className="rounded-[28px] bg-surface p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          changeFilter("search", draftSearch.trim());
        }}
      >
        <div className="account-form grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto]">
          <SearchInput
            visibleLabel
            placeholder="Expo, city or venue"
            id="registration-search"
            label="Search Expo, city or venue"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            onClear={() => {
              setDraftSearch("");
              changeFilter("search", "");
            }}
          />
          <FormField
            label="Registration status"
            labelIcon={FiCheckCircle}
            id="visit-status"
          >
            <Select
              className="rounded-full!"
              value={status}
              onChange={(event) => changeFilter("status", event.target.value)}
              options={[
                { value: "", label: "All statuses" },
                { value: "registered", label: "Registered" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
          </FormField>
          <FormField label="Expo timing" labelIcon={FiClock} id="visit-timing">
            <Select
              className="rounded-full!"
              value={timing}
              onChange={(event) => changeFilter("timing", event.target.value)}
              options={[
                { value: "", label: "Any time" },
                { value: "upcoming", label: "Upcoming" },
                { value: "ongoing", label: "Ongoing" },
                { value: "ended", label: "Ended" },
              ]}
            />
          </FormField>
          <FormField
            label="Sort registrations"
            labelIcon={FiList}
            id="visit-sort"
          >
            <Select
              className="rounded-full!"
              value={sort}
              onChange={(event) => changeFilter("sort", event.target.value)}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
              ]}
            />
          </FormField>
          <Button
            type="submit"
            leadingIcon={<FiSearch aria-hidden="true" />}
            className="sm:col-span-2 xl:col-span-1"
          >
            Search
          </Button>
        </div>
      </form>
      {!error &&
        (loading ? (
          <div className="rounded-[28px] bg-surface p-6">
            <Loader label="Loading registrations" />
          </div>
        ) : result?.registrations?.length ? (
          <>
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {result.registrations.map((registration) => {
                const expo = registration.expoDetails;
                const isPublic =
                  expo?.status === "published" && expo.timing !== "ended";
                const canCheckFeedback =
                  registration.status === "registered" &&
                  ["published", "completed"].includes(expo?.status) &&
                  ["ongoing", "ended"].includes(expo?.timing);
                return (
                  <article
                    key={registration.id}
                    className="flex min-w-0 flex-col justify-between gap-5 rounded-[28px] bg-surface p-5 sm:p-6 wrap-anywhere"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {expo?.startDate && (
                          <time
                            dateTime={expo.startDate}
                            className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[var(--tile-text)] ${registration.status === "cancelled" || expo.timing === "ended" ? "bg-surface-soft text-ink!" : expo.timing === "ongoing" ? "bg-[var(--tile-mint)]" : "bg-[var(--tile-blue)]"}`}
                          >
                            <FiCalendar aria-hidden="true" />
                            {formatDate(expo.startDate, expo.timezone)}
                          </time>
                        )}
                        <StatusBadge status={registration.status} />
                      </div>
                      <h2 className="text-xl font-semibold tracking-tight text-ink">
                        {expo?.title || "Expo unavailable"}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span>
                          Registered {formatDate(registration.registeredAt)}
                        </span>
                        {expo?.timing && <StatusBadge status={expo.timing} />}
                      </div>

                      {expo && (
                        <div className="space-y-2 text-sm text-ink-secondary">
                          <p className="flex items-center gap-2">
                            <FiClock className="shrink-0" aria-hidden="true" />
                            {expo.timing === "ended" ? "Ended" : "Ends"}{" "}
                            {formatDate(expo.endDate, expo.timezone)}
                          </p>
                          <p className="flex items-center gap-2">
                            <FiMapPin className="shrink-0" aria-hidden="true" />
                            {[expo.venue, expo.city].filter(Boolean).join(", ")}
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                      <Button
                        className="rounded-full! min-h-10!"
                        size="sm"
                        onClick={(event) =>
                          showDetails(registration.id, event.currentTarget)
                        }
                      >
                        {isPublic &&
                        registration.status === "registered" &&
                        registration.registrationNumber &&
                        !registration.checkedInAt
                          ? "View entry pass"
                          : "View details"}
                      </Button>
                      {isPublic && (
                        <Link
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface-soft px-3 text-sm font-semibold hover:bg-hover"
                          to={`/expos/${registration.expo}`}
                        >
                          View Expo <FiArrowUpRight aria-hidden="true" />
                        </Link>
                      )}
                      {canCheckFeedback && (
                        <Link
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface-soft px-3 text-sm font-semibold hover:bg-hover"
                          to={`/attendee/feedback?expoId=${registration.expo}&feedbackType=expo`}
                        >
                          Leave Expo feedback
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <Pagination
              page={page}
              totalPages={result.pagination?.totalPages || 1}
              onPageChange={(value) => changeFilter("page", String(value))}
            />
          </>
        ) : (
          <EmptyState
            title="No registrations found"
            description="Try another filter, or browse Expos to register for an upcoming event."
            action={
              <Link className="action-link" to="/attendee?view=expos">
                Explore Expos
              </Link>
            }
          />
        ))}
      {detailError && !cancelOpen && (
        <ErrorState title="Registration details" message={detailError} />
      )}
      {invalidLink ? (
        <ErrorState
          title="Registration details"
          message="Invalid registration link."
        />
      ) : detailsLoading ? (
        <Loader label="Loading registration details" />
      ) : (
        registrationId &&
        details?.error && (
          <ErrorState
            title="Registration details"
            message={details.error}
            onRetry={() => showDetails(registrationId)}
          />
        )
      )}
      {selected && !detailsLoading && (
        <section
          role="region"
          ref={detailsRef}
          tabIndex={-1}
          aria-label="Registration details"
          className="space-y-4 rounded-[28px] border border-line bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Registration details
              </p>
              <h2 className="mt-1 text-xl font-semibold">
                {selected.expoDetails?.title || "Expo unavailable"}
              </h2>
            </div>
            <Button variant="ghost" onClick={() => showDetails(null)}>
              Close details
            </Button>
          </div>
          <StatusBadge status={selected.status} />
          <EntryPass registration={selected} />
          <dl className="grid gap-3 text-sm text-ink-secondary sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-ink">Registered</dt>
              <dd>{formatDate(selected.registeredAt)}</dd>
            </div>
            {selected.cancelledAt && (
              <div>
                <dt className="font-semibold text-ink">Cancelled</dt>
                <dd>{formatDate(selected.cancelledAt)}</dd>
              </div>
            )}
            {selected.expoDetails && (
              <div>
                <dt className="font-semibold text-ink">Expo dates</dt>
                <dd>
                  {formatDate(
                    selected.expoDetails.startDate,
                    selected.expoDetails.timezone,
                  )}{" "}
                  –{" "}
                  {formatDate(
                    selected.expoDetails.endDate,
                    selected.expoDetails.timezone,
                  )}
                </dd>
              </div>
            )}
            {selected.cancellationReason && (
              <div>
                <dt className="font-semibold text-ink">Cancellation reason</dt>
                <dd>{selected.cancellationReason}</dd>
              </div>
            )}
          </dl>
          {selected.status === "registered" &&
            selected.expoDetails?.timing === "upcoming" && (
              <Button
                variant="outline"
                onClick={() => {
                  setReason("");
                  setDetailError("");
                  setCancelOpen(true);
                }}
              >
                Cancel registration
              </Button>
            )}
          {selected.status === "registered" &&
            selected.expoDetails?.timing !== "upcoming" && (
              <p className="text-sm text-ink-secondary">
                Cancellation closes when the Expo starts.
              </p>
            )}
        </section>
      )}
      <Modal
        open={cancelOpen}
        title="Cancel Expo registration?"
        onClose={() => {
          if (!pending) setCancelOpen(false);
        }}
        footer={
          <>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setCancelOpen(false)}
            >
              Keep registration
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={cancelRegistration}
            >
              Cancel registration
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm text-ink-secondary">
          <p>
            Cancelling this Expo registration also cancels its active session
            bookings. The server confirms the change, and you can register again
            if registration is still open.
          </p>
          <div className="account-form">
            <FormField
              id="registration-cancel-reason"
              label="Reason (optional)"
              labelIcon={FiEdit3}
            >
              <Textarea
                id="registration-cancel-reason"
                value={reason}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Why are you cancelling?"
              />
            </FormField>
          </div>{" "}
          {detailError && (
            <Alert tone="error" dynamic>
              {detailError}
            </Alert>
          )}
        </div>
      </Modal>
    </section>
  );
}
