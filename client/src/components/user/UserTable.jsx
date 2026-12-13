import DataTable from "../common/DataTable.jsx";
import Avatar from "../common/Avatar.jsx";
import StatusBadge from "../common/StatusBadge.jsx";
import Button from "../common/Button.jsx";
import { Link } from "react-router-dom";
import { FiEdit2, FiMail } from "react-icons/fi";
import { profileImageUrl } from "../../services/accountService.js";
import {
  canManageUserStatus,
  formatUserDate,
} from "../../services/adminCatalog.js";
export default function UserTable({
  users,
  actorId,
  onDetails,
  onStatus,
  onEdit,
  onReset,
}) {
  const columns = [
    {
      key: "name",
      header: "User",
      render: (user) => (
        <div className="flex min-w-0 items-center gap-3 text-left sm:min-w-52">
          <Avatar src={profileImageUrl(user.profileImage)} name={user.name} />
          <div className="min-w-0 wrap-anywhere">
            <p className="font-semibold">
              {user.name}
              {user.id === actorId && " (you)"}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">{user.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (user) => (
        <span className="capitalize">
          {user.role === "admin" ? "Administrator" : user.role}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (user) => (
        <StatusBadge status={user.isActive ? "active" : "inactive"} />
      ),
    },
    {
      key: "createdAt",
      header: "Joined (UTC)",
      render: (user) => (
        <span className="whitespace-nowrap">
          {formatUserDate(user.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (user) => (
        <div className="flex min-w-0 max-w-72 flex-wrap items-center justify-end gap-2 sm:min-w-40 sm:justify-start">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onDetails(user.id)}
            aria-label={`View details for ${user.name}`}
          >
            View details
          </Button>
          {user.role === "admin" && user.id === actorId && (
            <Link
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-2xl border border-line bg-surface-soft px-3 text-sm font-semibold whitespace-nowrap text-ink transition-colors hover:bg-hover"
              to="/account"
            >
              <FiEdit2 aria-hidden="true" />
              Edit my profile
            </Link>
          )}
          {user.role === "admin" && canManageUserStatus(user, actorId) && (
            <>
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<FiEdit2 aria-hidden="true" />}
                onClick={() => onEdit(user)}
                aria-label={`Edit ${user.name}`}
              >
                Edit
              </Button>
              {user.isActive && (
                <Button
                  size="sm"
                  variant="outline"
                  leadingIcon={<FiMail aria-hidden="true" />}
                  onClick={() => onReset(user)}
                  aria-label={`Send password reset to ${user.name}`}
                >
                  Send reset link
                </Button>
              )}
            </>
          )}
          {canManageUserStatus(user, actorId) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onStatus(user)}
              aria-label={`${user.isActive ? "Deactivate" : "Activate"} ${user.name}`}
            >
              {user.isActive ? "Deactivate" : "Activate"}
            </Button>
          )}
        </div>
      ),
    },
  ];
  return (
    <div className="participation-history">
      <DataTable
        columns={columns}
        rows={users}
        caption="User accounts"
        emptyMessage="No matching users"
      />
    </div>
  );
}
