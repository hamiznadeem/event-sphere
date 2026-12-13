import { useState } from "react";
import { FiCheck, FiX } from "react-icons/fi";
import Button from "../common/Button.jsx";
import ConfirmDialog from "../common/ConfirmDialog.jsx";
import ReasonDialog from "./floor/ReservationReasonDialog.jsx";
import {
  approveApplication,
  rejectApplication,
} from "../../services/adminApplicationService.js";
import { getApiError } from "../../services/api.js";

export default function ApplicationActions({
  application,
  applicationId,
  onReviewed,
  onError,
}) {
  const booth = application.requestedBooth;
  const company = application.exhibitorDetails;
  const expo = application.expoDetails?.title;
  const [feedback, setFeedback] = useState("");
  const [action, setAction] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  async function review() {
    if (pending || !action) return;
    if (action === "reject" && reason.trim().length < 2) {
      setFeedback("Enter a rejection reason of at least 2 characters.");
      return;
    }
    setPending(true);
    setFeedback("");
    try {
      const reviewed =
        action === "approve"
          ? await approveApplication(applicationId)
          : await rejectApplication(applicationId, reason.trim());
      setAction("");
      setReason("");
      await onReviewed(reviewed, action);
    } catch (failure) {
      const message = getApiError(failure).message;
      if ([403, 404, 409].includes(failure.response?.status)) {
        setAction("");
        setReason("");
        onError(message);
      } else {
        setFeedback(message);
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap gap-2 [&_button]:rounded-full">
        <Button
          leadingIcon={<FiCheck aria-hidden="true" />}
          onClick={() => {
            onError("");
            setFeedback("");
            setAction("approve");
          }}
        >
          {booth ? "Approve & allocate" : "Approve"}
        </Button>
        <Button
          leadingIcon={<FiX aria-hidden="true" />}
          variant="destructive"
          onClick={() => {
            onError("");
            setFeedback("");
            setAction("reject");
          }}
        >
          {booth ? "Reject both" : "Reject"}
        </Button>
      </div>
      <ReasonDialog
        action={action === "reject" ? action : null}
        title={
          booth
            ? `Reject application and booth ${booth.boothNumber} request?`
            : "Reject application?"
        }
        label={
          expo
            ? `Reason for rejection · ${company?.companyName || "Exhibitor"} · ${expo}`
            : "Reason for rejection"
        }
        confirmLabel={booth ? "Reject both" : "Confirm review"}
        reason={reason}
        onReason={setReason}
        error={feedback}
        pending={pending}
        onConfirm={review}
        onClose={() => {
          setReason("");
          setAction("");
          setFeedback("");
        }}
      />
      <ConfirmDialog
        open={action === "approve"}
        title={
          booth
            ? "Approve application and allocate booth?"
            : "Approve application?"
        }
        description={
          feedback ||
          (booth
            ? `Allocate booth ${booth.boothNumber} on ${booth.floorName} to ${company?.companyName || "this exhibitor"}${expo ? " for " + expo : ""}. If the booth is unavailable, the application will stay pending.`
            : `Approve ${company?.companyName || "this exhibitor"}${expo ? " for " + expo : ""}? The exhibitor will be notified.`)
        }
        confirmLabel={booth ? "Approve & allocate" : "Confirm review"}
        pending={pending}
        onConfirm={review}
        onCancel={() => setAction("")}
      />
    </>
  );
}
