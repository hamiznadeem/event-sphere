import Modal from "../common/Modal.jsx";
import Avatar from "../common/Avatar.jsx";
import StatusBadge from "../common/StatusBadge.jsx";
import Button from "../common/Button.jsx";
import EmptyState from "../common/EmptyState.jsx";
import { formatUserDate } from "../../services/adminCatalog.js";
import { profileImageUrl } from "../../services/accountService.js";
export default function UserDetailsPanel({ open, user, onClose }) {
  return (
    <Modal
      open={open}
      title="User details"
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Return to user list
        </Button>
      }
    >
      {!user ? (
        <EmptyState
          title="User unavailable"
          description="The requested account could not be found."
        />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} src={profileImageUrl(user.profileImage)} />
            <h3 className="text-xl font-semibold">{user.name}</h3>
          </div>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-ink-muted">Email</dt>
              <dd className="mt-1 break-all">{user.email}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Role</dt>
              <dd className="mt-1 capitalize">
                {user.role === "admin" ? "Administrator" : user.role}
              </dd>
            </div>
            <div>
              <dt className="mb-1 text-ink-muted">Account status</dt>
              <dd>
                <StatusBadge status={user.isActive ? "active" : "inactive"} />
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Phone</dt>
              <dd className="mt-1">{user.phone || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Joined (UTC)</dt>
              <dd className="mt-1">{formatUserDate(user.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Last login (UTC)</dt>
              <dd className="mt-1">{formatUserDate(user.lastLogin)}</dd>
            </div>
          </dl>
          <p className="text-sm text-ink-secondary">
            {user.role === "admin"
              ? "Manage other administrators from the Admins tab. Update your own profile in Account settings."
              : "Use the account status action in the user list to change access."}
          </p>
        </div>
      )}
    </Modal>
  );
}
