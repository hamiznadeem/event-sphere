import { FiArrowLeft } from "react-icons/fi";
import { FiStar } from "react-icons/fi";
import { useCallback, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import FeedbackForm from "../../components/shared/participantHelp/FeedbackForm.jsx";
import {
  helpLink,
  helpPanel,
  labelValue,
  objectId,
} from "../../components/shared/participantHelp/HelpFields.jsx";
import { useParticipantResource } from "../../components/shared/participantHelp/useParticipantResource.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiError } from "../../services/api.js";
import { ownFeedbackApi } from "../../services/participantHelpService.js";
import { formatDate } from "../../utils/dateFormat.js";

export default function FeedbackDetailPage() {
  const { feedbackId } = useParams();
  return <FeedbackDetail key={feedbackId} id={feedbackId} />;
}

function FeedbackDetail({ id }) {
  const { user } = useAuth();
  const { state } = useLocation();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(
    state?.created ? "Feedback submitted." : "",
  );
  const load = useCallback(() => ownFeedbackApi.detail(id), [id]);
  const valid = objectId(id);
  const resource = useParticipantResource(valid ? load : null, "feedback", id);
  const feedback = resource.data;

  async function save(changes) {
    if (pending || !feedback || feedback.status === "withdrawn") return;
    setPending(true);
    setError(null);
    setNotice("");
    try {
      if (changes) {
        await ownFeedbackApi.edit(id, changes);
        setNotice("Feedback updated.");
      } else {
        await ownFeedbackApi.withdraw(id);
        setNotice("Feedback withdrawn.");
      }
      setEditing(false);
      setConfirming(false);
      resource.refresh();
    } catch (failure) {
      setError(getApiError(failure, ["rating", "comment"]));
      setConfirming(false);
    } finally {
      setPending(false);
    }
  }
  const back = (
    <Link
      className={
        user.role === "attendee"
          ? "inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
          : helpLink
      }
      to={"/" + user.role + "/feedback"}
    >
      {user.role === "attendee" && <FiArrowLeft aria-hidden="true" />} Back to
      feedback
    </Link>
  );
  return (
    <div className="space-y-6">
      <PageMeta
        title="Feedback details"
        description="Review your submitted feedback."
      />
      {back}
      <PageHeader title="Feedback details" />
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
          title="Feedback unavailable"
          message="This feedback link is invalid."
        />
      ) : resource.loading ? (
        <Loader label="Loading feedback" />
      ) : resource.error ? (
        <ErrorState
          title="Feedback unavailable"
          message={resource.error}
          onRetry={resource.refresh}
        />
      ) : (
        feedback && (
          <article
            className={
              user.role === "attendee" ? helpPanel + " max-w-3xl" : helpPanel
            }
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-ink-secondary">
                  {labelValue(feedback.feedbackType)} feedback
                </p>
                <h2 className="break-words text-2xl font-semibold">
                  {feedback.sessionTitle ||
                    feedback.exhibitorName ||
                    feedback.expoTitle ||
                    "Unavailable target"}
                </h2>
                {feedback.feedbackType !== "expo" && feedback.expoTitle && (
                  <p className="text-sm text-ink-secondary">
                    {feedback.expoTitle}
                  </p>
                )}
              </div>
              <StatusBadge status={feedback.status} />
            </div>
            <p className="text-sm text-ink-secondary">
              Submitted {formatDate(feedback.createdAt)}
            </p>
            {feedback.status === "hidden" && feedback.moderationReason && (
              <Alert title="Feedback hidden by the organizer">
                {feedback.moderationReason}
              </Alert>
            )}
            {editing && feedback.status !== "withdrawn" ? (
              <>
                <FeedbackForm
                  initial={feedback}
                  pending={pending}
                  fieldErrors={error?.errors}
                  submitLabel="Save changes"
                  onSubmit={save}
                />
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                >
                  Cancel editing
                </Button>
              </>
            ) : (
              <>
                <p
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-semibold ${user.role === "attendee" ? "bg-[var(--tile-lime)] text-[var(--tile-text)]" : "bg-surface-soft"}`}
                >
                  <FiStar aria-hidden="true" fill="currentColor" />
                  {feedback.rating} out of 5
                </p>
                <p
                  className={
                    user.role === "attendee"
                      ? "whitespace-pre-wrap rounded-[20px] bg-surface-soft p-5 leading-relaxed"
                      : "whitespace-pre-wrap break-words text-ink-secondary"
                  }
                >
                  {feedback.comment || "No comment was added."}
                </p>
                {feedback.status !== "withdrawn" && (
                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditing(true);
                        setError(null);
                      }}
                    >
                      Edit feedback
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => setConfirming(true)}
                    >
                      Withdraw feedback
                    </Button>
                  </div>
                )}
              </>
            )}
          </article>
        )
      )}
      <ConfirmDialog
        open={confirming}
        title="Withdraw this feedback?"
        description="Withdrawn feedback stays in your history and cannot be edited or resubmitted for the same target."
        destructive
        pending={pending}
        confirmLabel="Withdraw feedback"
        onCancel={() => setConfirming(false)}
        onConfirm={() => save(null)}
      />
    </div>
  );
}
