import { expoRegistrationState } from "../../../hooks/useExpoTiming.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import Modal from "../../common/Modal.jsx";
import ExpoRegistrationForm from "./ExpoRegistrationForm.jsx";
import Loader from "../../common/Loader.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import { getApiError } from "../../../services/api.js";
import {
  getExpoRegistrationAvailability,
  getMyExpoRegistration,
  registerForExpo,
} from "../../../services/attendeeRegistrationService.js";

export default function ExpoRegistrationAction({
  expoId,
  expoTitle,
  timing,
  onChanged,
  revision = 0,
}) {
  const [status, setStatus] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [loadedFor, setLoadedFor] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const requestKey = `${expoId}:${revision}:${refresh}`;
  const state = expoRegistrationState(timing, availability);
  const canRegister = state === "open";
  const loading = loadedFor !== requestKey;

  useEffect(() => {
    if (!expoId || timing === "ended") return undefined;
    let active = true;
    getMyExpoRegistration(expoId)
      .then(async (nextStatus) => {
        if (!active) return;
        setStatus(nextStatus);
        if (!nextStatus.isRegistered) {
          const nextAvailability =
            await getExpoRegistrationAvailability(expoId);
          if (active) {
            setAvailability(nextAvailability);
            setReceipt(null);
          }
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
  }, [expoId, refresh, requestKey, timing]);

  async function confirmRegistration(visit) {
    if (pending || loading || loadError || !canRegister) return;
    setPending(true);
    setError("");
    try {
      const result = await registerForExpo(expoId, visit);
      setConfirmOpen(false);
      setReceipt(result);
      setRefresh((value) => value + 1);
      onChanged?.();
    } catch (failure) {
      if (failure.response?.status === 400 || failure.response?.status === 422)
        throw failure;
      setConfirmOpen(false);
      setError(getApiError(failure).message);
      setRefresh((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  if (!expoId) return null;
  if (state === "ended")
    return <StatusBadge status="ended" label="Expo ended" />;
  // The status endpoint returns a summary, while the receipt includes the pass number.
  const registration = receipt?.registration ?? status?.registration;
  const closeForm = () => {
    if (!pending) setConfirmOpen(false);
  };
  return (
    <div className="min-w-0 space-y-3 wrap-anywhere">
      {error && (
        <Alert tone="error" dynamic>
          {error}
        </Alert>
      )}
      {receipt && (
        <Alert tone="success" title="Expo registration confirmed." dynamic>
          {receipt.emailStatus === "sent"
            ? "Check your email for your QR code and PDF pass. Save the PDF for offline entry."
            : receipt.emailStatus === "failed"
              ? "The confirmation email could not be sent. Your registration is saved."
              : "Email confirmation is unavailable. Your registration is saved."}
        </Alert>
      )}
      {registration?.id && (
        <div className="space-y-2 rounded-[20px] bg-surface-soft p-4">
          {registration.registrationNumber && (
            <>
              <p className="text-sm font-medium text-ink-secondary">
                Registration number
              </p>
              <p className="font-mono text-sm">
                {registration.registrationNumber}
              </p>
            </>
          )}
          <Link
            className="inline-flex min-h-11 items-center rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
            to={`/attendee/registrations?registrationId=${registration.id}`}
          >
            View entry pass
          </Link>
        </div>
      )}
      {loading ? (
        <Loader label="Checking Expo registration" />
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
            Retry Expo availability
          </Button>
        </div>
      ) : status?.isRegistered ? (
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status="registered" />
          <Link className="action-link" to="/attendee/registrations">
            View my registrations
          </Link>
        </div>
      ) : canRegister ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            className="rounded-full!"
            onClick={() => {
              setError("");
              setConfirmOpen(true);
            }}
          >
            Register for Expo
          </Button>
          {availability.remainingSlots !== null && (
            <span className="text-sm text-ink-secondary">
              {availability.remainingSlots}{" "}
              {availability.remainingSlots === 1 ? "place" : "places"} remaining
            </span>
          )}
        </div>
      ) : state === "full" ? (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="full" label="Fully booked" />
          <span className="text-sm text-ink-secondary">
            No places remaining.
          </span>
        </div>
      ) : (
        <p className="text-sm text-ink-secondary">
          Expo registration is currently closed.
        </p>
      )}
      <Modal
        open={confirmOpen}
        title="Register for Expo"
        onClose={closeForm}
        className="max-w-2xl!"
      >
        {loadError || status?.isRegistered || !canRegister ? (
          <Alert tone="warning" dynamic>
            {loadError ||
              (status?.isRegistered
                ? "You’re already registered."
                : "Registration is currently closed.")}
          </Alert>
        ) : (
          <ExpoRegistrationForm
            expoTitle={expoTitle}
            pending={pending || loading}
            onSubmit={confirmRegistration}
            onClose={closeForm}
          />
        )}
      </Modal>
    </div>
  );
}
