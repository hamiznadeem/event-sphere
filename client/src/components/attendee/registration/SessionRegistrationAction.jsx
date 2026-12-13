import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import Loader from "../../common/Loader.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import { getApiError } from "../../../services/api.js";
import {
  getMyExpoRegistration,
  getMySessionRegistrationStatus,
  getSessionRegistrationAvailability,
  registerForSession,
} from "../../../services/attendeeRegistrationService.js";

export default function SessionRegistrationAction({
  expoId,
  sessionId,
  onChanged,
  revision = 0,
}) {
  const [status, setStatus] = useState(null);
  const [expoStatus, setExpoStatus] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [loadedFor, setLoadedFor] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const requestKey = `${expoId}:${sessionId}:${revision}:${refresh}`;
  const loading = loadedFor !== requestKey;

  useEffect(() => {
    if (!expoId || !sessionId) return undefined;
    let active = true;
    Promise.all([
      getMySessionRegistrationStatus(sessionId),
      getMyExpoRegistration(expoId),
    ])
      .then(async ([nextStatus, nextExpoStatus]) => {
        if (!active) return;
        setStatus(nextStatus);
        setExpoStatus(nextExpoStatus);
        if (!nextStatus.isRegistered) {
          const nextAvailability = await getSessionRegistrationAvailability(
            expoId,
            sessionId,
          );
          if (active) setAvailability(nextAvailability);
        } else setAvailability(null);
        if (active) setLoadError("");
      })
      .catch((failure) => {
        if (!active) return;
        setAvailability(null);
        setLoadError(getApiError(failure).message);
      })
      .finally(() => active && setLoadedFor(requestKey));
    return () => {
      active = false;
    };
  }, [expoId, sessionId, refresh, requestKey]);

  async function confirmRegistration() {
    if (pending || !availability?.registrationOpen || !expoStatus?.isRegistered)
      return;
    setPending(true);
    setError("");
    try {
      await registerForSession(sessionId);
      setConfirmOpen(false);
      setNotice("Session registration confirmed.");
      setRefresh((value) => value + 1);
      onChanged?.();
    } catch (failure) {
      setConfirmOpen(false);
      setError(getApiError(failure).message);
      setRefresh((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  if (!expoId || !sessionId) return null;
  return (
    <div className="space-y-3">
      {error && (
        <Alert tone="error" dynamic>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" dynamic>
          {notice}
        </Alert>
      )}
      {loading ? (
        <Loader label="Checking session registration" />
      ) : loadError ? (
        <div className="space-y-2">
          <Alert tone="error" dynamic>
            {loadError}
          </Alert>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Retry session availability
          </Button>
        </div>
      ) : status?.isRegistered ? (
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status="registered" />
          <Link className="action-link" to="/attendee/schedule">
            View my schedule
          </Link>
        </div>
      ) : !availability?.registrationRequired ? (
        <p className="text-sm text-ink-secondary">
          No booking is required for this session.
        </p>
      ) : !expoStatus?.isRegistered ? (
        <p className="text-sm text-ink-secondary">
          Register for the Expo before booking this session.
        </p>
      ) : availability?.registrationOpen ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setConfirmOpen(true)}>Book session</Button>
          <span className="text-sm text-ink-secondary">
            {availability.remainingSeats}{" "}
            {availability.remainingSeats === 1 ? "seat" : "seats"} remaining
          </span>
        </div>
      ) : (
        <p className="text-sm text-ink-secondary">
          Session booking is currently closed.
        </p>
      )}
      <ConfirmDialog
        open={confirmOpen}
        title="Book this session?"
        description="Your booking is confirmed only after the server checks Expo registration, timing and available seats."
        confirmLabel="Book session"
        pending={pending}
        onConfirm={confirmRegistration}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
