import FormField from "../../components/common/FormField.jsx";
import {
  FiArrowLeft,
  FiFileText,
  FiMic,
  FiUsers,
  FiSearch,
  FiEdit3,
  FiSave,
} from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import Modal from "../../components/common/Modal.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import Input from "../../components/common/Input.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import SessionForm from "../../components/admin/schedule/SessionForm.jsx";
import SessionRegistrationPanel from "../../components/admin/schedule/SessionRegistrationPanel.jsx";
import { displaySessionTime } from "../../components/admin/schedule/sessionDates.js";
import {
  assignSpeakers,
  changeSessionStatus,
  deleteSession,
  getSession,
  listSpeakers,
} from "../../services/adminScheduleService.js";
import { getExpo } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";

export default function SessionEditPage() {
  const { expoId, sessionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [expo, setExpo] = useState(null);
  const [session, setSession] = useState(null);
  const [speakers, setSpeakers] = useState([]);
  const [speakerIds, setSpeakerIds] = useState([]);
  const [speakerSearch, setSpeakerSearch] = useState("");
  const [speakerPage, setSpeakerPage] = useState(1);
  const [speakerPages, setSpeakerPages] = useState(1);
  const [tab, setTab] = useState("details");
  const [confirm, setConfirm] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([getExpo(expoId), getSession(sessionId)])
      .then(([expoResult, sessionResult]) => {
        if (live) {
          setExpo(expoResult);
          setSession(sessionResult);
          setSpeakerIds(sessionResult.speakerIds || []);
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
  }, [expoId, sessionId, revision]);
  useEffect(() => {
    let live = true;
    listSpeakers({
      page: speakerPage,
      limit: 20,
      search: speakerSearch || undefined,
      sort: "nameAsc",
    })
      .then((result) => {
        if (live) {
          setSpeakers(result.speakers);
          setSpeakerPages(result.pagination.totalPages || 1);
        }
      })
      .catch((failure) => {
        if (live) setError(getApiError(failure).message);
      });
    return () => {
      live = false;
    };
  }, [speakerPage, speakerSearch]);
  const refresh = () => setRevision((value) => value + 1);
  async function saveSpeakers() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await assignSpeakers(sessionId, speakerIds);
      refresh();
    } catch (failure) {
      setError(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }
  async function runAction() {
    if (!confirm || busy) return;
    if (confirm === "cancel" && reason.trim().length < 2) {
      setError("Enter a cancellation reason of at least 2 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (confirm === "delete") {
        await deleteSession(sessionId);
        navigate(`/admin/expos/${expoId}/schedule`);
        return;
      }
      await changeSessionStatus(
        sessionId,
        confirm,
        confirm === "cancel" ? { cancellationReason: reason } : {},
      );
      setConfirm("");
      setReason("");
      refresh();
    } catch (failure) {
      setError(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Loader label="Loading session" />;
  if (error && (!session || !expo))
    return (
      <Alert tone="error" title="Session unavailable">
        {error}
      </Alert>
    );
  if (session.expo !== expoId || expo.createdBy !== user?.id)
    return (
      <Alert tone="error" title="Creator access required">
        This session belongs to another Expo or administrator.
      </Alert>
    );
  const editable = ["draft", "published"].includes(session.status);
  const actions =
    session.status === "draft"
      ? ["publish", "delete"]
      : session.status === "published"
        ? ["unpublish", "cancel", "complete"]
        : [];
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <Link
        to={`/admin/expos/${expoId}/schedule`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" />
        Back to schedule
      </Link>
      <PageHeader
        title={session.title}
        description={`${displaySessionTime(session.startTime, expo.timezone)} · ${expo.timezone}`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={session.status} />
        {actions.map((action) => (
          <Button
            key={action}
            variant={
              action === "delete" || action === "cancel"
                ? "destructive"
                : "outline"
            }
            onClick={() => setConfirm(action)}
          >
            {action[0].toUpperCase() + action.slice(1)}
          </Button>
        ))}
      </div>
      {error && (
        <Alert tone="error" title="Request failed">
          {error}
        </Alert>
      )}
      <div className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-3 max-sm:[&_button]:flex-col max-sm:[&_button]:rounded-2xl! max-sm:[&_button]:py-2 max-sm:[&_button]:px-1! max-sm:[&_button]:text-xs!">
        {[
          ["details", "Details", FiFileText],
          ["speakers", "Speakers", FiMic],
          ["registrations", "Registrations", FiUsers],
        ].map(([value, label, Icon]) => (
          <Button
            key={value}
            aria-pressed={tab === value}
            leadingIcon={<Icon aria-hidden="true" />}
            variant={tab === value ? "primary" : "outline"}
            onClick={() => setTab(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {tab === "details" &&
        (editable ? (
          <SessionForm
            key={session.updatedAt}
            expoId={expoId}
            session={session}
            timezone={expo.timezone}
            onSaved={refresh}
          />
        ) : (
          <EmptyState
            title="Session is read-only"
            description="Completed and cancelled sessions cannot be edited."
          />
        ))}
      {tab === "speakers" && (
        <div className="space-y-4 rounded-[28px] bg-surface p-5">
          <p className="text-sm text-ink-secondary">
            Assign up to 10 speakers. The server validates schedule conflicts
            and published-session restrictions.
          </p>
          <p className="text-sm">Selected: {speakerIds.length} / 10</p>
          <div className="flex flex-wrap gap-2">
            {session.speakers
              ?.filter((speaker) => speakerIds.includes(speaker.id))
              .map((speaker) => (
                <span
                  key={speaker.id}
                  className="rounded-full bg-surface-soft px-3 py-1 text-sm"
                >
                  {speaker.name}
                </span>
              ))}
          </div>
          <div className="account-form">
            <FormField
              id="speaker-lookup"
              label="Search available speakers"
              labelIcon={FiSearch}
            >
              <Input
                placeholder="Search speakers"
                value={speakerSearch}
                onChange={(event) => {
                  setSpeakerSearch(event.target.value);
                  setSpeakerPage(1);
                }}
                className="max-w-sm rounded-full!"
              />
            </FormField>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {speakers.map((speaker) => (
              <label
                key={speaker.id}
                className="flex items-center gap-3 rounded-2xl border border-transparent bg-surface-soft p-4 text-sm has-checked:border-control-line has-checked:bg-accent-soft"
              >
                <input
                  type="checkbox"
                  checked={speakerIds.includes(speaker.id)}
                  disabled={
                    !editable ||
                    (!speakerIds.includes(speaker.id) &&
                      (!speaker.isActive || speakerIds.length >= 10))
                  }
                  onChange={(event) =>
                    setSpeakerIds((current) =>
                      event.target.checked
                        ? [...current, speaker.id]
                        : current.filter((id) => id !== speaker.id),
                    )
                  }
                />
                <span>
                  {speaker.name} · {speaker.designation}
                  {!speaker.isActive ? " (inactive)" : ""}
                </span>
              </label>
            ))}
          </div>
          <Pagination
            page={speakerPage}
            totalPages={speakerPages}
            onPageChange={setSpeakerPage}
          />
          <Button
            leadingIcon={<FiSave aria-hidden="true" />}
            onClick={saveSpeakers}
            loading={busy}
            disabled={!editable}
          >
            Save speakers
          </Button>
        </div>
      )}
      {tab === "registrations" && (
        <SessionRegistrationPanel sessionId={sessionId} enabled />
      )}
      <ConfirmDialog
        open={Boolean(confirm) && confirm !== "cancel"}
        title={`${confirm[0]?.toUpperCase() || ""}${confirm.slice(1)} session?`}
        description={
          confirm === "delete"
            ? "Delete is allowed only when server rules permit it."
            : "The server will validate this session transition."
        }
        destructive={["cancel", "delete"].includes(confirm)}
        pending={busy}
        onConfirm={runAction}
        onCancel={() => {
          if (!busy) setConfirm("");
        }}
      />
      <Modal
        open={confirm === "cancel"}
        title="Cancel session?"
        onClose={() => {
          if (!busy) setConfirm("");
        }}
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirm("")}
            >
              Keep session
            </Button>
            <Button
              variant="destructive"
              disabled={reason.trim().length < 2}
              loading={busy}
              onClick={runAction}
            >
              Cancel session
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-ink-secondary">
            Registered attendees will be notified after the server confirms
            cancellation.
          </p>
          <div className="account-form">
            <FormField
              id="session-cancel-reason"
              label="Cancellation reason"
              labelIcon={FiEdit3}
              required
              hint="Enter at least 2 characters."
            >
              <Input
                disabled={busy}
                placeholder="Explain why this session is cancelled"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={1000}
              />
            </FormField>
          </div>
        </div>
      </Modal>
    </div>
  );
}
