import { FiEdit3 } from "react-icons/fi";
import FormField from "../../common/FormField.jsx";
import Textarea from "../../common/Textarea.jsx";
import Button from "../../common/Button.jsx";
import Modal from "../../common/Modal.jsx";

export default function ReservationReasonDialog({
  action,
  title,
  label = "Reason",
  confirmLabel = "Confirm",
  error,
  reason,
  onReason,
  onClose,
  onConfirm,
  pending,
}) {
  return (
    <Modal
      open={Boolean(action)}
      className="[&_button]:rounded-full"
      title={title || `${action || "Update"} reservation`}
      onClose={pending ? () => {} : onClose}
      footer={
        <>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Close
          </Button>
          <Button
            variant="destructive"
            disabled={reason.trim().length < 2}
            loading={pending}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="account-form">
        <FormField
          id="decision-reason"
          label={label}
          labelIcon={FiEdit3}
          required
          hint="Enter at least 2 characters."
          error={error}
        >
          <Textarea
            disabled={pending}
            placeholder="Explain your decision"
            minLength={2}
            maxLength={1000}
            value={reason}
            onChange={(event) => onReason(event.target.value)}
          />
        </FormField>
      </div>
    </Modal>
  );
}
