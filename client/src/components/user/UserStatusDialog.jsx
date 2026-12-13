import ConfirmDialog from "../common/ConfirmDialog.jsx";
import { canManageUserStatus } from "../../services/adminCatalog.js";
export default function UserStatusDialog({
  actorId,
  user,
  onConfirm,
  onCancel,
  pending = false,
}) {
  const eligible = canManageUserStatus(user, actorId);
  const action = user?.isActive ? "Deactivate" : "Activate";
  return (
    <ConfirmDialog
      open={eligible}
      title={`${action} account?`}
      description={`${user?.name || "This user"}: ${user?.isActive ? "deactivation prevents sign-in and invalidates existing sessions." : "activation allows this account to sign in."} The server will apply this change.`}
      confirmLabel={`Confirm ${user?.isActive ? "Deactivation" : "Activation"}`}
      destructive={user?.isActive}
      pending={pending}
      onConfirm={() => {
        if (eligible && !pending) onConfirm(user);
      }}
      onCancel={onCancel}
    />
  );
}
