import {
  FiArrowLeft,
  FiArrowUpRight,
  FiStar,
  FiFilter,
  FiTag,
  FiCalendar,
  FiFlag,
  FiEyeOff,
  FiEye,
  FiEdit3,
  FiMessageCircle,
  FiInbox,
  FiCheckCircle,
  FiClock,
  FiLock,
  FiSend,
  FiSliders,
  FiUserPlus,
  FiCheck,
  FiFileText,
} from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import {
  HelpHeading,
  helpPanel as panelClass,
  labelValue,
  optionsFor,
  ticketStatuses,
  ticketCategories,
  feedbackStatuses,
  feedbackTypes,
} from "../../components/shared/participantHelp/HelpFields.jsx";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  analyticsApi,
  feedbackApi,
  supportApi,
} from "../../services/adminModerationService.js";
import { getApiError } from "../../services/api.js";
import PageHeader from "../../components/common/PageHeader.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import Button from "../../components/common/Button.jsx";
import Alert from "../../components/common/Alert.jsx";
import Loader from "../../components/common/Loader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Input from "../../components/common/Input.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import Select from "../../components/common/Select.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";

const linkClass =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover";
const priorities = ["low", "medium", "high", "urgent"];
const filterLabels = {
  feedbackType: ["Feedback type", FiTag],
  rating: ["Rating", FiStar],
  status: ["Status", FiFilter],
  category: ["Category", FiTag],
  priority: ["Priority", FiFlag],
};

function QueueSummary({ counts, rating }) {
  const items = [
    ["total", FiInbox, "bg-[var(--tile-blue)]"],
    ["open", FiMessageCircle, "bg-[var(--tile-lime)]"],
    ["in_progress", FiClock, "bg-[var(--tile-lavender)]"],
    ["resolved", FiCheckCircle, "bg-[var(--tile-mint)]"],
    ["closed", FiLock, "bg-surface-soft"],
    ["active", FiCheckCircle, "bg-[var(--tile-mint)]"],
    ["hidden", FiEyeOff, "bg-[var(--tile-lavender)]"],
    ["withdrawn", FiLock, "bg-surface-soft"],
    ["expo_rating", FiStar, "bg-[var(--tile-lime)]"],
  ];
  const stats = { ...counts, expo_rating: rating };
  return (
    <dl
      aria-label={
        rating === undefined ? "Support summary" : "Expo feedback summary"
      }
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
    >
      {items
        .filter(([key]) => stats[key] !== undefined)
        .map(([key, Icon, tone]) => (
          <div key={key} className="rounded-[24px] bg-surface p-4">
            <dt className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-secondary">
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-full text-[var(--tile-text)] ${tone}`}
              >
                <Icon aria-hidden="true" size={17} />
              </span>
              {labelValue(key)}
            </dt>
            <dd className="mt-3 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
              {stats[key]}
            </dd>
          </div>
        ))}
    </dl>
  );
}
function Priority({ value }) {
  const tone =
    value === "urgent"
      ? "bg-error-soft text-error"
      : value === "high"
        ? "bg-warning-soft text-warning"
        : "bg-surface-soft text-ink-secondary";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ${tone}`}
    >
      <FiFlag aria-hidden="true" />
      {value}
    </span>
  );
}
function useRemote(load) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const refresh = useCallback(async () => {
    setState((old) => ({ ...old, loading: true, error: "" }));
    try {
      setState({ loading: false, data: await load(), error: "" });
    } catch (error) {
      setState({
        loading: false,
        data: null,
        error: getApiError(error).message,
      });
    }
  }, [load]);
  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  return { ...state, refresh };
}
function State({ resource, children }) {
  if (resource.loading) return <Loader label="Loading administrator data" />;
  if (resource.error)
    return <ErrorState message={resource.error} onRetry={resource.refresh} />;
  return children;
}
function ListFilters({ params, setParams, fields, expoFilter }) {
  function change(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setParams(next);
  }
  return (
    <div
      className={`grid gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-2 sm:p-5 [&>div]:min-w-0 ${expoFilter ? "lg:grid-cols-[1.4fr_1.3fr_1fr_1fr_0.8fr]" : "lg:grid-cols-[1.5fr_1fr_1fr_1fr]"}`}
    >
      <div className={expoFilter ? "sm:col-span-2 lg:col-span-1" : ""}>
        <SearchInput
          visibleLabel
          id="admin-list-search"
          label={expoFilter ? "Search feedback" : "Search tickets"}
          placeholder={
            expoFilter ? "Search comments" : "Ticket number or subject"
          }
          value={params.get("search") || ""}
          onChange={(event) => change("search", event.target.value)}
          onClear={() => change("search", "")}
          maxLength={100}
        />
      </div>
      {expoFilter && (
        <div className="account-form">
          <FormField id="feedback-expo" label="Expo ID" labelIcon={FiCalendar}>
            <Input
              className="min-h-11! rounded-full!"
              value={params.get("expoId") || ""}
              onChange={(event) => change("expoId", event.target.value.trim())}
              maxLength={24}
              placeholder="All your Expos"
            />
          </FormField>
        </div>
      )}
      {fields.map(([key, choices]) => {
        const [label, icon] = filterLabels[key];
        return (
          <div key={key} className="account-form">
            <FormField id={"filter-" + key} label={label} labelIcon={icon}>
              <Select
                className="min-h-11! rounded-full!"
                placeholder="All"
                options={optionsFor(choices)}
                value={params.get(key) || ""}
                onChange={(event) => change(key, event.target.value)}
              />
            </FormField>
          </div>
        );
      })}
    </div>
  );
}
function ListPage({
  title,
  api,
  keyName,
  totalName,
  fields,
  columns,
  detailPath,
  expoFilter = false,
  children,
}) {
  const [params, setParams] = useSearchParams();
  const allowed = [
    "search",
    "page",
    "limit",
    "sort",
    ...(expoFilter ? ["expoId"] : []),
    ...fields.map(([key]) => key),
  ];
  const query = Object.fromEntries(
    [...params].filter(([key]) => allowed.includes(key)),
  );
  const request = JSON.stringify(query);
  const load = useCallback(() => api.list(JSON.parse(request)), [api, request]);
  const resource = useRemote(load);
  const pagination = resource.data?.pagination;
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <PageHeader
        title={title}
        description={
          expoFilter
            ? "Review ratings and comments for your Expos, sessions and exhibitors."
            : "Review requests, assign tickets and reply to participants."
        }
      />
      {children}
      <ListFilters
        params={params}
        setParams={setParams}
        fields={fields}
        expoFilter={expoFilter}
      />
      <State resource={resource}>
        <div className="participation-history sm:[&_td]:align-middle">
          <DataTable
            caption={title}
            rows={resource.data?.[keyName] || []}
            columns={[
              ...columns,
              {
                key: "action",
                header: "Action",
                render: (item) => (
                  <Link
                    className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface-soft px-4 font-semibold hover:bg-action hover:text-action-text"
                    to={detailPath(item.id)}
                  >
                    Review <FiArrowUpRight aria-hidden="true" />
                  </Link>
                ),
              },
            ]}
            emptyMessage="No records match these filters."
          />
        </div>
        <p className="text-sm text-ink-secondary">
          {pagination?.[totalName] ?? 0} records
        </p>
        <Pagination
          page={pagination?.currentPage || 1}
          totalPages={pagination?.totalPages || 0}
          onPageChange={(page) => {
            const next = new URLSearchParams(params);
            next.set("page", String(page));
            setParams(next);
          }}
        />
      </State>
    </div>
  );
}
export function ManageFeedbackPage() {
  const [params] = useSearchParams();
  const expoId = params.get("expoId") || "";
  const load = useCallback(
    () =>
      /^[a-f0-9]{24}$/i.test(expoId)
        ? analyticsApi.feedback(expoId)
        : Promise.resolve(null),
    [expoId],
  );
  const summary = useRemote(load);
  return (
    <ListPage
      title="Feedback moderation"
      api={feedbackApi}
      keyName="feedback"
      totalName="totalFeedback"
      detailPath={(id) => `/admin/feedback/${id}`}
      expoFilter
      fields={[
        ["feedbackType", feedbackTypes],
        ["status", feedbackStatuses],
        ["rating", ["1", "2", "3", "4", "5"]],
      ]}
      columns={[
        {
          key: "feedbackType",
          header: "Type",
          render: (row) => labelValue(row.feedbackType),
        },
        {
          key: "rating",
          header: "Rating",
          render: (row) => (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold">
              <FiStar aria-hidden="true" />
              {row.rating}/5
            </span>
          ),
        },
        {
          key: "context",
          header: "Context",
          render: (row) =>
            row.sessionTitle ||
            row.exhibitorName ||
            row.expoTitle ||
            row.expoId,
        },
        {
          key: "status",
          header: "Status",
          render: (row) => <StatusBadge status={row.status} />,
        },
      ]}
    >
      {expoId && !/^[a-f0-9]{24}$/i.test(expoId) && (
        <Alert tone="error">Use a 24-character Expo ID.</Alert>
      )}
      {summary.data && (
        <QueueSummary
          counts={summary.data.feedback}
          rating={summary.data.expoRating?.averageRating ?? "No ratings"}
        />
      )}
    </ListPage>
  );
}
export function FeedbackReviewPage() {
  const { feedbackId } = useParams();
  const load = useCallback(() => feedbackApi.get(feedbackId), [feedbackId]);
  const resource = useRemote(load);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  async function change() {
    if (working) return;
    setWorking(true);
    setMessage("");
    try {
      if (confirm === "hide") await feedbackApi.hide(feedbackId, reason.trim());
      else await feedbackApi.restore(feedbackId);
      setConfirm("");
      setReason("");
      setMessage("Feedback moderation saved.");
      await resource.refresh();
    } catch (error) {
      setConfirm("");
      setMessage(getApiError(error).message);
    } finally {
      setWorking(false);
    }
  }
  const feedback = resource.data;
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <Link className={linkClass} to="/admin/feedback">
        <FiArrowLeft aria-hidden="true" />
        Back to feedback
      </Link>
      <PageHeader title="Feedback review" />
      <State resource={resource}>
        {feedback && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
            <article className={panelClass}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <HelpHeading icon={FiStar}>
                  {feedback.expoTitle || feedback.expoId || "Expo feedback"}
                </HelpHeading>
                <StatusBadge status={feedback.status} />
              </div>
              <p className="text-sm text-ink-secondary">
                {labelValue(feedback.feedbackType)} feedback{" "}
                {feedback.sessionTitle || feedback.exhibitorName
                  ? " · " + (feedback.sessionTitle || feedback.exhibitorName)
                  : ""}
                {feedback.createdAt && " · " + formatDate(feedback.createdAt)}
              </p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <FiStar
                    key={star}
                    size={20}
                    aria-hidden="true"
                    fill={star <= feedback.rating ? "currentColor" : "none"}
                    className={
                      star <= feedback.rating ? "text-ink" : "text-ink-muted"
                    }
                  />
                ))}
                <strong className="ml-2">{feedback.rating}/5</strong>
              </div>
              <p className="rounded-[20px] bg-surface-soft p-5 whitespace-pre-wrap">
                {feedback.comment || "No comment provided."}
              </p>
            </article>
            <aside className={panelClass}>
              <HelpHeading icon={FiSliders} compose>
                Moderation
              </HelpHeading>
              {feedback.moderationReason && (
                <Alert title="Moderation reason">
                  {feedback.moderationReason}
                </Alert>
              )}
              {feedback.status === "active" && (
                <div className="account-form space-y-4">
                  <FormField
                    id="moderation-reason"
                    label="Reason for hiding"
                    labelIcon={FiEdit3}
                    required
                    hint="Enter at least 2 characters."
                  >
                    <Textarea
                      placeholder="Explain why this feedback should be hidden"
                      value={reason}
                      maxLength={500}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </FormField>
                  <Button
                    className="w-full"
                    leadingIcon={<FiEyeOff aria-hidden="true" />}
                    disabled={reason.trim().length < 2}
                    onClick={() => setConfirm("hide")}
                  >
                    Hide feedback
                  </Button>
                </div>
              )}
              {feedback.status === "hidden" && (
                <Button
                  className="w-full"
                  leadingIcon={<FiEye aria-hidden="true" />}
                  onClick={() => setConfirm("restore")}
                >
                  Restore feedback
                </Button>
              )}
              {feedback.status === "withdrawn" && (
                <p className="text-sm text-ink-secondary">
                  Withdrawn feedback cannot be moderated here.
                </p>
              )}
            </aside>
          </div>
        )}
      </State>
      {message && (
        <Alert dynamic title="Moderation result">
          {message}
        </Alert>
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={`${confirm === "hide" ? "Hide" : "Restore"} feedback?`}
        description={
          confirm === "hide"
            ? "Hide this feedback from public view?"
            : "Make this feedback visible again?"
        }
        pending={working}
        onCancel={() => setConfirm("")}
        onConfirm={change}
      />
    </div>
  );
}
export function ManageSupportPage() {
  const load = useCallback(() => analyticsApi.support(), []);
  const summary = useRemote(load);
  return (
    <ListPage
      title="Support queue"
      api={supportApi}
      keyName="tickets"
      totalName="totalTickets"
      detailPath={(id) => `/admin/support/${id}`}
      fields={[
        ["status", ticketStatuses],
        ["priority", priorities],
        ["category", ticketCategories],
      ]}
      columns={[
        { key: "ticketNumber", header: "Ticket" },
        {
          key: "subject",
          header: "Subject",
          render: (row) => <span className="font-semibold">{row.subject}</span>,
        },
        {
          key: "priority",
          header: "Priority",
          render: (row) => <Priority value={row.priority} />,
        },
        {
          key: "status",
          header: "Status",
          render: (row) => <StatusBadge status={row.status} />,
        },
      ]}
    >
      {summary.data && <QueueSummary counts={summary.data.tickets} />}
    </ListPage>
  );
}
export function SupportTicketPage() {
  const { ticketId } = useParams();
  const [replyPage, setReplyPage] = useState(1);
  const load = useCallback(
    () =>
      Promise.all([
        supportApi.get(ticketId),
        supportApi.replies(ticketId, { page: replyPage, limit: 20 }),
      ]),
    [ticketId, replyPage],
  );
  const resource = useRemote(load);
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("in_progress");
  const [adminId, setAdminId] = useState("");
  const [feedback, setFeedback] = useState("");
  const [working, setWorking] = useState(false);
  async function perform(task, afterSave) {
    if (working) return;
    setWorking(true);
    setFeedback("");
    try {
      await task();
      afterSave?.();
      setFeedback("Ticket updated.");
      await resource.refresh();
    } catch (error) {
      setFeedback(getApiError(error).message);
    } finally {
      setWorking(false);
    }
  }
  const [ticket, replyData] = resource.data || [];
  const canReply =
    ticket?.status === "open" || ticket?.status === "in_progress";
  const canResolve = canReply;
  const selectedStatus = ticket?.status === "in_progress" ? "resolved" : status;
  const currentPriority = priority || ticket?.priority || "medium";
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <Link to="/admin/support" className={linkClass}>
        <FiArrowLeft aria-hidden="true" />
        Back to support queue
      </Link>
      <PageHeader
        title={ticket?.subject || "Support ticket"}
        description={ticket?.ticketNumber}
      />
      {feedback && (
        <Alert
          dynamic
          title="Ticket result"
          tone={feedback === "Ticket updated." ? "success" : "error"}
        >
          {feedback}
        </Alert>
      )}
      <State resource={resource}>
        {ticket && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,34%)]">
            <div className="min-w-0 space-y-5">
              <article className={panelClass}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <HelpHeading icon={FiInbox}>Request</HelpHeading>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={ticket.status} />
                    <Priority value={ticket.priority} />
                  </div>
                </div>
                <p className="text-sm text-ink-secondary">
                  {ticket.expoTitle || "General support"} ·{" "}
                  {labelValue(ticket.category)}
                  {ticket.createdAt && " · " + formatDate(ticket.createdAt)}
                </p>
                <p className="whitespace-pre-wrap">{ticket.description}</p>
                {ticket.resolutionNote && (
                  <Alert title="Resolution" tone="success">
                    {ticket.resolutionNote}
                  </Alert>
                )}
              </article>
              <section className={panelClass}>
                <HelpHeading icon={FiMessageCircle} compose>
                  Replies
                </HelpHeading>
                {replyData?.replies?.length ? (
                  replyData.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className={`space-y-2 rounded-2xl p-4 sm:max-w-[90%] ${reply.isMine ? "ml-auto rounded-br-sm bg-accent-soft" : "rounded-bl-sm bg-surface-soft"}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <strong className="text-sm capitalize">
                          {reply.isMine ? "You" : reply.senderRole}
                        </strong>
                        {reply.createdAt && (
                          <time
                            className="text-xs text-ink-secondary"
                            dateTime={reply.createdAt}
                          >
                            {formatDate(reply.createdAt)} ·{" "}
                            {formatTime(reply.createdAt)} UTC
                          </time>
                        )}
                      </div>
                      <p className="text-sm whitespace-pre-wrap">
                        {reply.message}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-ink-secondary">No replies yet.</p>
                )}
                <Pagination
                  page={replyData?.pagination?.currentPage || replyPage}
                  totalPages={replyData?.pagination?.totalPages || 0}
                  onPageChange={setReplyPage}
                />
                {canReply && (
                  <div className="account-form space-y-4 border-t border-line pt-4">
                    <FormField
                      id="ticket-reply"
                      label="Reply"
                      labelIcon={FiEdit3}
                      required
                    >
                      <Textarea
                        placeholder="Write a reply to the requester"
                        maxLength={3000}
                        disabled={working}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                    </FormField>
                    <Button
                      className="max-sm:w-full"
                      leadingIcon={<FiSend aria-hidden="true" />}
                      disabled={!message.trim()}
                      loading={working}
                      onClick={() =>
                        perform(
                          () => supportApi.reply(ticketId, message.trim()),
                          () => setMessage(""),
                        )
                      }
                    >
                      Send reply
                    </Button>
                  </div>
                )}
              </section>
            </div>
            <aside className={panelClass}>
              <HelpHeading icon={FiSliders}>Ticket settings</HelpHeading>
              {ticket.status === "closed" ? (
                <p className="text-sm text-ink-secondary">
                  Closed tickets are read-only.
                </p>
              ) : (
                <>
                  <div className="account-form space-y-3">
                    <FormField
                      id="ticket-priority"
                      label="Priority"
                      labelIcon={FiFlag}
                    >
                      <Select
                        value={currentPriority}
                        disabled={working}
                        onChange={(e) => setPriority(e.target.value)}
                        options={optionsFor(priorities)}
                      />
                    </FormField>
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled={currentPriority === ticket.priority}
                      loading={working}
                      onClick={() =>
                        perform(
                          () => supportApi.priority(ticketId, currentPriority),
                          () => setPriority(""),
                        )
                      }
                    >
                      Update priority
                    </Button>
                  </div>
                  <div className="account-form space-y-3 border-t border-line pt-4">
                    <FormField
                      id="ticket-admin"
                      label="Assign administrator ID"
                      labelIcon={FiUserPlus}
                      required
                    >
                      <Input
                        value={adminId}
                        disabled={working}
                        onChange={(e) => setAdminId(e.target.value.trim())}
                        placeholder="24-character administrator ID"
                      />
                    </FormField>
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled={!/^[a-f0-9]{24}$/i.test(adminId)}
                      loading={working}
                      onClick={() =>
                        perform(
                          () => supportApi.assign(ticketId, adminId),
                          () => setAdminId(""),
                        )
                      }
                    >
                      Assign
                    </Button>
                  </div>
                  {canResolve && (
                    <div className="account-form space-y-4 border-t border-line pt-4">
                      <FormField
                        id="ticket-status"
                        label="Status"
                        labelIcon={FiFilter}
                      >
                        <Select
                          value={selectedStatus}
                          disabled={working}
                          onChange={(e) => setStatus(e.target.value)}
                          options={optionsFor(
                            ticket.status === "open"
                              ? ["in_progress", "resolved"]
                              : ["resolved"],
                          )}
                        />
                      </FormField>
                      <FormField
                        id="ticket-note"
                        label="Resolution note"
                        labelIcon={FiFileText}
                        required={selectedStatus === "resolved"}
                      >
                        <Textarea
                          rows={3}
                          value={note}
                          disabled={working}
                          placeholder="Describe the outcome"
                          maxLength={3000}
                          onChange={(e) => setNote(e.target.value)}
                        />
                      </FormField>
                      <Button
                        className="w-full"
                        leadingIcon={<FiCheck aria-hidden="true" />}
                        disabled={
                          (selectedStatus === "resolved" || !!note.trim()) &&
                          note.trim().length < 2
                        }
                        loading={working}
                        onClick={() =>
                          perform(
                            () =>
                              supportApi.status(
                                ticketId,
                                selectedStatus,
                                note.trim(),
                              ),
                            () => setNote(""),
                          )
                        }
                      >
                        Update status
                      </Button>
                    </div>
                  )}
                  {ticket.status === "resolved" && (
                    <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                      <Button
                        loading={working}
                        onClick={() =>
                          perform(() => supportApi.reopen(ticketId))
                        }
                      >
                        Reopen ticket
                      </Button>
                      <Button
                        variant="outline"
                        loading={working}
                        onClick={() =>
                          perform(() => supportApi.close(ticketId))
                        }
                      >
                        Close ticket
                      </Button>
                    </div>
                  )}
                </>
              )}
            </aside>
          </div>
        )}
      </State>
    </div>
  );
}
