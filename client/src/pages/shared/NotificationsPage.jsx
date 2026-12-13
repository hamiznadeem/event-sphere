import IconButton from "../../components/common/IconButton.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import FormField from "../../components/common/FormField.jsx";
import {
  FiBell,
  FiSliders,
  FiArrowUpRight,
  FiCheck,
  FiCheckCircle,
  FiX,
  FiFilter,
  FiCalendar,
  FiGrid,
  FiFileText,
  FiMessageCircle,
  FiStar,
  FiHelpCircle,
} from "react-icons/fi";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import Select from "../../components/common/Select.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useRealtime } from "../../context/RealtimeContext.jsx";
import { getApiError } from "../../services/api.js";
import {
  dismissNotification,
  listNotifications,
  readAllNotifications,
  readNotification,
} from "../../services/notificationService.js";
import { notificationDestination } from "../../utils/notificationDestination.js";
import { formatDate, formatTime } from "../../utils/dateFormat.js";

const activityIcons = {
  conversation: FiMessageCircle,
  supportTicket: FiHelpCircle,
  feedback: FiStar,
  application: FiFileText,
  reservation: FiGrid,
  expo: FiCalendar,
  session: FiCalendar,
  eventRegistration: FiCalendar,
  sessionRegistration: FiCalendar,
};

const activities = {
  conversation: { action: "Open chat", color: "bg-[var(--tile-blue)]" },
  feedback: { action: "View feedback", color: "bg-[var(--tile-lavender)]" },
  supportTicket: { action: "View ticket", color: "bg-[var(--tile-mint)]" },
  application: { action: "Review application", color: "bg-[var(--tile-lime)]" },
  expo: { action: "View Expo", color: "bg-[var(--tile-blue)]" },
  session: { action: "View schedule", color: "bg-[var(--tile-lavender)]" },
};

function attendeeActivity(item, destination) {
  if (destination === "/attendee/registrations")
    return { action: "My registrations", color: "bg-[var(--tile-blue)]" };
  if (destination === "/attendee/schedule")
    return { action: "My schedule", color: "bg-[var(--tile-lavender)]" };
  if (item.relatedType === "session")
    return { ...activities.session, action: "View session" };
  return activities[item.relatedType];
}

const filters = [
  { value: "", label: "All notifications" },
  { value: "false", label: "Unread" },
  { value: "true", label: "Read" },
];

export default function NotificationsPage() {
  const { user } = useAuth();
  const quickFilters = user.role !== "exhibitor";
  const {
    unreadCount,
    connectionVersion,
    notificationRevision,
    applyNotificationChange,
  } = useRealtime();
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      listNotifications({
        page,
        limit: 12,
        ...(filter && { isRead: filter }),
        ...(search.trim() && { search: search.trim() }),
      })
        .then((data) => {
          if (!active) return;
          const lastPage = Math.max(1, data.pagination.totalPages);
          if (page > lastPage) setPage(lastPage);
          else setResult(data);
          setError("");
        })
        .catch((failure) => {
          if (active) setError(getApiError(failure).message);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filter, search, page, refresh, notificationRevision, connectionVersion]);

  async function perform(action, id) {
    if (pending) return;
    setPending(true);
    setActionError("");
    setNotice("");
    try {
      const data = await action(id);
      applyNotificationChange(data);
      setRefresh((value) => value + 1);
      setNotice(
        action === dismissNotification
          ? "Notification dismissed."
          : action === readAllNotifications
            ? "Notifications marked as read."
            : "Notification marked as read.",
      );
    } catch (failure) {
      setActionError(getApiError(failure).message);
    } finally {
      setPending(false);
      setConfirmation(null);
    }
  }

  function goToPage(next) {
    if (next === page) return;
    setResult(null);
    setPage(next);
  }

  function updateFilter(value) {
    if (filter === value) return;
    setError("");
    setResult(null);
    setPage(1);
    setFilter(value);
  }

  function updateSearch(value) {
    setResult(null);
    setError("");
    setPage(1);
    setSearch(value);
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageMeta
        title="Notifications"
        description="Read and manage your EventSphere notifications."
      />
      <PageHeader
        title="Notifications"
        description={
          unreadCount === null
            ? "Updates about your EventSphere activity."
            : `${unreadCount} unread`
        }
        action={
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-semibold hover:bg-hover"
            to="/account?section=preferences"
          >
            <FiSliders aria-hidden="true" /> Notification preferences
          </Link>
        }
      />
      <div
        className={`grid items-end gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-2 sm:p-5 ${quickFilters ? "lg:grid-cols-[minmax(0,1fr)_auto_auto]" : "lg:grid-cols-[minmax(0,1fr)_minmax(13rem,0.6fr)_auto]"}`}
      >
        <div className="min-w-0">
          <SearchInput
            id="notification-search"
            visibleLabel
            placeholder="Search by keyword"
            label="Search notifications"
            value={search}
            maxLength={100}
            onChange={(event) => updateSearch(event.target.value)}
            onClear={() => updateSearch("")}
          />
        </div>
        {quickFilters ? (
          <div
            role="group"
            aria-label="Filter notifications"
            className="flex rounded-full bg-surface-soft p-1"
          >
            {filters.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => updateFilter(value)}
                className={`min-h-9 flex-1 rounded-full px-3 text-sm font-semibold lg:px-5 ${filter === value ? "bg-action text-action-text" : "text-ink-secondary hover:bg-hover hover:text-ink"}`}
              >
                {value ? label : "All"}
              </button>
            ))}
          </div>
        ) : (
          <div className="account-form min-w-0">
            <FormField
              id="notification-filter"
              labelIcon={FiFilter}
              label="Filter notifications"
            >
              <Select
                className="min-h-11! rounded-full!"
                options={filters}
                value={filter}
                onChange={(event) => updateFilter(event.target.value)}
              />
            </FormField>
          </div>
        )}
        <Button
          className="rounded-full! sm:col-span-2 lg:col-span-1"
          leadingIcon={<FiCheckCircle aria-hidden="true" />}
          disabled={pending || unreadCount === 0}
          onClick={() => setConfirmation({ all: true })}
        >
          Mark all as read
        </Button>
      </div>
      {notice && (
        <Alert tone="success" dynamic>
          {notice}
        </Alert>
      )}
      {actionError && (
        <Alert tone="error" dynamic>
          {actionError}
        </Alert>
      )}
      {error ? (
        <ErrorState
          title="Notifications unavailable"
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      ) : !result ? (
        <Loader label="Loading notifications" />
      ) : !result.notifications.length ? (
        <EmptyState
          title="No notifications in this view"
          description="New activity will appear here when EventSphere has an update for you."
        />
      ) : (
        <>
          <ul className="divide-y divide-line rounded-[28px] bg-surface px-4 sm:px-6">
            {result.notifications.map((item) => {
              const destination = notificationDestination(item, user.role);
              const activity =
                user.role === "attendee"
                  ? attendeeActivity(item, destination)
                  : quickFilters && activities[item.relatedType];
              const ActivityIcon = activityIcons[item.relatedType] || FiBell;
              return (
                <li
                  key={item.id}
                  className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-5 sm:gap-x-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center"
                >
                  <span
                    className={`grid size-10 sm:size-12 shrink-0 place-items-center rounded-full ${item.isRead ? "bg-surface-soft text-ink-secondary" : `${activity?.color || "bg-[var(--tile-mint)]"} text-[var(--tile-text)]`}`}
                  >
                    <ActivityIcon size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1.5 wrap-anywhere">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{item.title}</h2>
                      {!item.isRead && (
                        <span className="rounded-full bg-[var(--tile-lime)] px-2.5 py-1 text-xs font-semibold text-[var(--tile-text)]">
                          Unread
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-ink-secondary">{item.message}</p>
                    <time
                      className="text-xs text-ink-muted"
                      dateTime={item.createdAt}
                    >
                      {formatDate(item.createdAt)} ·{" "}
                      {formatTime(item.createdAt)} UTC
                    </time>
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-1.5 sm:col-start-2 sm:col-span-1 lg:col-start-3 lg:max-w-[24rem] lg:justify-end">
                    {destination && (
                      <Link
                        to={destination}
                        aria-label={activity?.action || "Open related item"}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface-soft px-3 text-sm font-semibold hover:bg-action hover:text-action-text"
                      >
                        {activity?.action || (
                          <>
                            Open
                            <span className="max-sm:sr-only">
                              {" "}
                              related item
                            </span>
                          </>
                        )}
                        <FiArrowUpRight aria-hidden="true" />
                      </Link>
                    )}
                    {!item.isRead && (
                      <Button
                        size="sm"
                        className="rounded-full! min-h-10!"
                        leadingIcon={<FiCheck aria-hidden="true" />}
                        variant="ghost"
                        disabled={pending}
                        onClick={() => perform(readNotification, item.id)}
                      >
                        Mark as read
                      </Button>
                    )}
                    <IconButton
                      label="Dismiss"
                      icon={<FiX size={18} />}
                      className="min-w-10! min-h-10!"
                      disabled={pending}
                      onClick={() => setConfirmation({ id: item.id })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            totalPages={result.pagination.totalPages}
            onPageChange={goToPage}
          />
        </>
      )}
      <ConfirmDialog
        open={Boolean(confirmation)}
        title={
          confirmation?.all
            ? "Mark all notifications as read?"
            : "Dismiss this notification?"
        }
        description={
          confirmation?.all
            ? "This updates all unread notifications, including those on other pages."
            : "This removes the notification from your inbox."
        }
        confirmLabel={
          confirmation?.all ? "Mark all as read" : "Dismiss notification"
        }
        pending={pending}
        onCancel={() => setConfirmation(null)}
        onConfirm={() =>
          confirmation?.all
            ? perform(readAllNotifications)
            : perform(dismissNotification, confirmation?.id)
        }
      />
    </div>
  );
}
