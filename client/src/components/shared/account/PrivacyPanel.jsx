import { FiShield } from "react-icons/fi";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import Checkbox from "../../common/Checkbox.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import {
  fetchAnalyticsConsent,
  saveAnalyticsConsent,
} from "../../../services/accountService.js";
import { getApiError } from "../../../services/api.js";
import useAccountSetting from "./useAccountSetting.js";

export default function PrivacyPanel() {
  const {
    value: consent,
    setValue: setConsent,
    loadError,
    retry,
  } = useAccountSetting(fetchAnalyticsConsent);
  const [draftAllowed, setDraftAllowed] = useState(null);
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  if (loadError)
    return (
      <ErrorState
        title="Analytics consent unavailable"
        message={loadError}
        onRetry={retry}
      />
    );
  if (!consent) return <Loader label="Loading analytics consent" />;

  const allowed = draftAllowed ?? consent.allowed;
  async function save() {
    if (submitting.current || allowed === consent.allowed) return;
    submitting.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const updated = await saveAnalyticsConsent(allowed);
      setConsent(updated);
      setDraftAllowed(null);
      setConfirmWithdrawal(false);
      setFeedback({
        tone: "success",
        message: updated.allowed
          ? "Analytics consent saved."
          : "Analytics consent withdrawn. Your recorded digital booth views have been deleted.",
      });
    } catch (error) {
      setConfirmWithdrawal(false);
      setFeedback({ tone: "error", message: getApiError(error).message });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!allowed && consent.allowed) setConfirmWithdrawal(true);
    else void save();
  }

  return (
    <section
      className="rounded-[28px] bg-surface p-5 sm:p-7"
      aria-labelledby="account-privacy-heading"
    >
      <h2
        id="account-privacy-heading"
        className="flex items-center gap-3 text-xl font-semibold tracking-tight"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-lime)] text-[var(--tile-text)]">
          <FiShield aria-hidden="true" />
        </span>
        Digital booth view analytics
      </h2>
      <p id="booth-consent-hint" className="my-4 text-sm text-ink-secondary">
        This optional setting controls recording of eligible booth views in
        EventSphere. It applies to online activity only. Records are kept for{" "}
        {consent.retentionDays} days and deleted if you withdraw consent.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4" aria-busy={pending}>
        <div className="rounded-[20px] bg-app p-5 [&_input]:accent-action [&_label]:cursor-pointer [&_label]:font-semibold">
          <Checkbox
            label="Allow digital booth view analytics"
            checked={allowed}
            disabled={pending}
            aria-describedby="booth-consent-hint"
            onChange={(event) => {
              setDraftAllowed(event.target.checked);
              setFeedback(null);
            }}
          />
        </div>
        {feedback && (
          <Alert dynamic tone={feedback.tone}>
            {feedback.message}
          </Alert>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            className="rounded-full! px-6! max-sm:w-full"
            loading={pending}
            disabled={allowed === consent.allowed}
          >
            Save consent
          </Button>
          <Link to="/privacy" className="action-link">
            Privacy information
          </Link>
        </div>
      </form>
      <ConfirmDialog
        open={confirmWithdrawal}
        title="Withdraw analytics consent?"
        description="The server will delete your recorded digital booth views."
        confirmLabel="Withdraw consent"
        destructive
        pending={pending}
        onConfirm={save}
        onCancel={() => setConfirmWithdrawal(false)}
      />
    </section>
  );
}
