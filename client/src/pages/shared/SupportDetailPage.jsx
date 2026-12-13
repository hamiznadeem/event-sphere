import { FiArrowLeft } from "react-icons/fi";
import { FiMessageCircle, FiEdit3, FiSend } from "react-icons/fi";
import { useCallback, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import FormField from "../../components/common/FormField.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import {
  helpLink,
  helpPanel,
  HelpHeading,
  labelValue,
  objectId,
} from "../../components/shared/participantHelp/HelpFields.jsx";
import { useParticipantResource } from "../../components/shared/participantHelp/useParticipantResource.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiError } from "../../services/api.js";
import { ownSupportApi } from "../../services/participantHelpService.js";
import { formatDate, formatTime } from "../../utils/dateFormat.js";

const replyPageSize = 20;

export default function SupportDetailPage() {
  const { ticketId } = useParams();
  return <TicketDetail key={ticketId} id={ticketId} />;
}

function TicketDetail({ id }) {
  const { user } = useAuth();
  const { state } = useLocation();
  const [page, setPage] = useState(1);
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(
    state?.created ? "Support ticket created." : "",
  );
  const valid = objectId(id);
  const load = useCallback(() => ownSupportApi.detail(id), [id]);
  const resource = useParticipantResource(
    valid ? load : null,
    "supportTicket",
    id,
  );
  const ticket = resource.data;
  const loadReplies = useCallback(
    () =>
      ownSupportApi.replies(id, { page, limit: replyPageSize, sort: "oldest" }),
    [id, page],
  );
  const replies = useParticipantResource(
    ticket?.id ? loadReplies : null,
    "supportTicket",
    id,
  );
  const canReply = ["open", "in_progress"].includes(ticket?.status);

  async function sendReply(event) {
    event.preventDefault();
    if (!canReply || pending || !reply.trim()) return;
    setError(null);
    setNotice("");
    setPending(true);
    try {
      await ownSupportApi.reply(id, reply.trim());
      const total = replies.data?.pagination?.totalReplies;
      if (typeof total === "number")
        setPage(Math.ceil((total + 1) / replyPageSize));
      setReply("");
      setNotice("Reply sent.");
      resource.refresh();
      replies.refresh();
    } catch (failure) {
      setError(getApiError(failure, ["message"]));
      if (failure.response?.status === 409) resource.refresh();
    } finally {
      setPending(false);
    }
  }

  async function changeStatus() {
    if (pending || !confirm) return;
    const reopening = confirm === "reopen";
    setError(null);
    setNotice("");
    setPending(true);
    try {
      if (reopening) await ownSupportApi.reopen(id);
      else await ownSupportApi.close(id);
      setNotice(reopening ? "Ticket reopened." : "Ticket closed.");
      resource.refresh();
    } catch (failure) {
      setError(getApiError(failure));
      if (failure.response?.status === 409) resource.refresh();
    } finally {
      setConfirm("");
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageMeta
        title="Support ticket"
        description="Review an open or historical support request."
      />
      <Link
        className={
          user.role === "attendee"
            ? "inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
            : helpLink
        }
        to={"/" + user.role + "/support"}
      >
        {user.role === "attendee" && <FiArrowLeft aria-hidden="true" />} Back to
        support
      </Link>
      <PageHeader title="Support ticket" description={ticket?.ticketNumber} />
      {notice && (
        <Alert tone="success" dynamic>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" dynamic>
          {error.message}
        </Alert>
      )}
      {!valid ? (
        <ErrorState
          title="Ticket unavailable"
          message="This ticket link is invalid."
        />
      ) : resource.loading ? (
        <Loader label="Loading support ticket" />
      ) : resource.error ? (
        <ErrorState
          title="Ticket unavailable"
          message={resource.error}
          onRetry={resource.refresh}
        />
      ) : (
        ticket && (
          <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <article className={helpPanel}>
              <div className="flex flex-wrap gap-3">
                <StatusBadge status={ticket.status} />
                <StatusBadge
                  status={ticket.priority}
                  label={labelValue(ticket.priority) + " priority"}
                />
              </div>
              <h2 className="break-words text-2xl font-semibold">
                {ticket.subject}
              </h2>
              <p className="text-sm text-ink-secondary">
                {labelValue(ticket.category)} ·{" "}
                {ticket.expoTitle ||
                  (ticket.expoId ? "Expo support" : "General support")}
              </p>
              <p
                className={
                  user.role === "attendee"
                    ? "whitespace-pre-wrap rounded-[20px] bg-surface-soft p-5 leading-relaxed"
                    : "whitespace-pre-wrap break-words text-ink-secondary"
                }
              >
                {ticket.description}
              </p>
              {ticket.resolutionNote && (
                <Alert title="Latest resolution note">
                  {ticket.resolutionNote}
                </Alert>
              )}
              {ticket.status === "resolved" && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setConfirm("reopen")}
                  >
                    Reopen ticket
                  </Button>
                  <Button variant="outline" onClick={() => setConfirm("close")}>
                    Close ticket
                  </Button>
                </div>
              )}
            </article>
            <section className={helpPanel} aria-labelledby="ticket-replies">
              <HelpHeading id="ticket-replies" icon={FiMessageCircle}>
                Replies
              </HelpHeading>
              {replies.loading ? (
                <Loader label="Loading replies" />
              ) : replies.error ? (
                <ErrorState
                  title="Replies unavailable"
                  message={replies.error}
                  onRetry={replies.refresh}
                />
              ) : (
                <>
                  {!replies.data?.replies.length ? (
                    <EmptyState title="No replies yet" />
                  ) : (
                    <ol className="space-y-3">
                      {replies.data.replies.map((item) => (
                        <li
                          key={item.id}
                          className={
                            "space-y-2 rounded-2xl p-4 sm:max-w-[90%] " +
                            (item.isMine
                              ? "ml-auto bg-accent-soft rounded-br-sm"
                              : "bg-surface-soft rounded-bl-sm")
                          }
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <strong className="text-sm">
                              {item.isMine ? "You" : "Support team"}
                            </strong>
                            <time
                              dateTime={item.createdAt}
                              className="text-xs text-ink-muted"
                            >
                              {formatDate(item.createdAt)} ·{" "}
                              {formatTime(item.createdAt)} UTC
                            </time>
                          </div>
                          <p className="whitespace-pre-wrap break-words">
                            {item.message}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                  <Pagination
                    page={page}
                    totalPages={replies.data?.pagination?.totalPages ?? 0}
                    onPageChange={setPage}
                  />
                </>
              )}
              {canReply ? (
                <form
                  className={
                    user.role === "attendee"
                      ? "account-form space-y-4 border-t border-line pt-5"
                      : "account-form space-y-4"
                  }
                  onSubmit={sendReply}
                >
                  <FormField
                    id="support-reply"
                    label="Your reply"
                    labelIcon={FiEdit3}
                    required
                    error={error?.errors?.message}
                  >
                    <Textarea
                      placeholder="Write a reply to the support team"
                      value={reply}
                      maxLength={3000}
                      disabled={pending}
                      onChange={(event) => setReply(event.target.value)}
                    />
                  </FormField>
                  <Button
                    type="submit"
                    className={user.role === "attendee" ? "max-sm:w-full" : ""}
                    trailingIcon={<FiSend aria-hidden="true" />}
                    loading={pending}
                    disabled={!reply.trim()}
                  >
                    Send reply
                  </Button>
                </form>
              ) : (
                <p className="text-sm text-ink-secondary">
                  {ticket.status === "resolved"
                    ? "Reopen this ticket if you need to reply."
                    : "Closed tickets are read-only."}
                </p>
              )}
            </section>
          </div>
        )
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm === "reopen" ? "Reopen this ticket?" : "Close this ticket?"
        }
        description={
          confirm === "reopen"
            ? "Reopening lets you add a reply."
            : "Closing makes this ticket read-only."
        }
        pending={pending}
        destructive={confirm === "close"}
        confirmLabel={confirm === "reopen" ? "Reopen ticket" : "Close ticket"}
        onCancel={() => setConfirm("")}
        onConfirm={changeStatus}
      />
    </div>
  );
}
