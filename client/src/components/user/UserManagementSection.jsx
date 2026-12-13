import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiUserPlus } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext.jsx";
import { forgotPassword } from "../../services/authService.js";
import ConfirmDialog from "../common/ConfirmDialog.jsx";
import AdminFormDialog from "./AdminFormDialog.jsx";
import {
  canManageUserStatus,
  changeAdminUserStatus,
  fetchAdminUser,
  fetchAdminUsers,
  readUserFilters,
} from "../../services/adminCatalog.js";
import { getApiError } from "../../services/api.js";
import Tabs from "../common/Tabs.jsx";
import SearchInput from "../common/SearchInput.jsx";
import Select from "../common/Select.jsx";
import Button from "../common/Button.jsx";
import Pagination from "../common/Pagination.jsx";
import Alert from "../common/Alert.jsx";
import Loader from "../common/Loader.jsx";
import ErrorState from "../common/ErrorState.jsx";
import UserTable from "./UserTable.jsx";
import UserDetailsPanel from "./UserDetailsPanel.jsx";
import UserStatusDialog from "./UserStatusDialog.jsx";

const roles = [
  { value: "attendee", label: "Attendees" },
  { value: "exhibitor", label: "Exhibitors" },
  { value: "admin", label: "Admins" },
];

export default function UserManagementSection() {
  const [params, setParams] = useSearchParams();
  const filters = readUserFilters(params);
  const role = filters.role || "attendee";
  return (
    <section aria-labelledby="users-heading" className="space-y-5">
      <h2 id="users-heading" className="text-2xl font-semibold">
        User management
      </h2>
      <Tabs
        pills
        label="Account types"
        items={roles}
        value={role}
        onChange={(next) => {
          if (next !== role) setParams({ view: "users", role: next });
        }}
      />
      <div
        role="tabpanel"
        aria-label={roles.find((item) => item.value === role).label}
      >
        <UserList key={role} filters={{ ...filters, role }} />
      </div>
    </section>
  );
}

function UserList({ filters }) {
  const actorId = useAuth()?.user?.id;
  const [editor, setEditor] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [params, setParams] = useSearchParams();
  const filtersKey = JSON.stringify(filters);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [statusUser, setStatusUser] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const loading = loadedKey !== filtersKey;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [actionError, setActionError] = useState("");
  const [revision, setRevision] = useState(0);
  const selectedId = params.get("user");
  useEffect(() => {
    let active = true;
    fetchAdminUsers(JSON.parse(filtersKey))
      .then((value) => {
        if (active) {
          setData(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setLoadedKey(filtersKey);
      });
    return () => {
      active = false;
    };
  }, [filtersKey, revision]);
  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    fetchAdminUser(selectedId)
      .then((value) => {
        if (active) setSelected(value);
      })
      .catch((failure) => {
        if (active) {
          setSelected(null);
          setActionError(getApiError(failure).message);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedId, revision]);
  function change(name, value) {
    setFeedback("");
    setActionError("");
    const next = new URLSearchParams(params);
    next.set("view", "users");
    if (name !== "user") next.delete("user");
    if (name !== "page" && name !== "user") next.delete("page");
    if (value) next.set(name, value);
    else next.delete(name);
    setSelected(null);

    setParams(next);
  }
  function closeDetails() {
    setSelected(null);
    const next = new URLSearchParams(params);
    next.delete("user");
    setParams(next);
  }
  function refreshList() {
    setLoadedKey("");
    setRevision((value) => value + 1);
  }
  function adminSaved(name, editing) {
    setEditor(null);
    if (!editing) setParams({ view: "users", role: "admin" });
    setFeedback(
      `${name}'s administrator account was ${editing ? "updated" : "created"}.`,
    );
    refreshList();
  }
  async function requestReset() {
    if (
      pending ||
      !resetUser?.isActive ||
      resetUser.role !== "admin" ||
      !actorId ||
      resetUser.id === actorId
    )
      return;
    setPending(true);
    try {
      await forgotPassword({ email: resetUser.email });
      setFeedback(
        `Password reset requested for ${resetUser.email}. Ask them to check their inbox.`,
      );
    } catch (failure) {
      setActionError(getApiError(failure).message);
    } finally {
      setResetUser(null);
      setPending(false);
    }
  }
  async function confirmStatus(user) {
    if (pending || !canManageUserStatus(user, actorId)) return;
    setPending(true);
    setFeedback("");
    try {
      await changeAdminUserStatus(user.id, !user.isActive, user.role);
      if (data?.users.length === 1 && filters.isActive && filters.page > 1)
        change("page", String(filters.page - 1));
      else refreshList();
      setFeedback(
        `${user.name}'s account was ${user.isActive ? "deactivated" : "activated"}.`,
      );
    } catch (failure) {
      setActionError(getApiError(failure).message);
    } finally {
      setStatusUser(null);
      setPending(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="space-y-4 rounded-[28px] bg-surface p-5 sm:p-6">
        <SearchInput
          id="user-search"
          label="Search users by name or email"
          value={filters.search}
          maxLength={100}
          onChange={(event) => change("search", event.target.value)}
          onClear={() => change("search", "")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            aria-label="Account status"
            value={filters.isActive}
            onChange={(event) => change("isActive", event.target.value)}
            options={[
              { value: "", label: "All statuses" },
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" },
            ]}
          />
          <Select
            aria-label="Sort users"
            value={filters.sort}
            onChange={(event) => change("sort", event.target.value)}
            options={[
              { value: "newest", label: "Newest first" },
              { value: "oldest", label: "Oldest first" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setParams({ view: "users", role: filters.role });
            }}
          >
            Reset filters
          </Button>
          {filters.role === "admin" && (
            <Button
              leadingIcon={<FiUserPlus aria-hidden="true" />}
              onClick={() => {
                setFeedback("");
                setActionError("");
                setEditor({});
              }}
            >
              Add admin
            </Button>
          )}
        </div>
      </div>
      {(feedback || actionError) && (
        <Alert
          dynamic
          tone={actionError ? "error" : "success"}
          title="Account update"
        >
          <span className="wrap-anywhere">{actionError || feedback}</span>
        </Alert>
      )}
      {error && !loading ? (
        <ErrorState
          title="User list unavailable"
          message={error}
          onRetry={refreshList}
        />
      ) : loading ? (
        <Loader label="Loading users" />
      ) : (
        <>
          <p className="text-sm text-ink-secondary">
            {data?.pagination?.totalUsers || 0} users · Page{" "}
            {data?.pagination?.currentPage || 1} of{" "}
            {Math.max(1, data?.pagination?.totalPages || 0)}
          </p>
          <UserTable
            actorId={actorId}
            onEdit={(user) => {
              setFeedback("");
              setActionError("");
              setEditor(user);
            }}
            onReset={(user) => {
              setFeedback("");
              setActionError("");
              setResetUser(user);
            }}
            users={data?.users || []}
            onDetails={(id) => change("user", id)}
            onStatus={(user) => {
              setFeedback("");
              setActionError("");
              setStatusUser(user);
            }}
          />
          <Pagination
            page={data?.pagination?.currentPage || 1}
            totalPages={data?.pagination?.totalPages || 0}
            onPageChange={(value) => change("page", String(value))}
          />
        </>
      )}
      <UserDetailsPanel
        open={Boolean(selectedId)}
        user={selected}
        onClose={closeDetails}
      />
      <UserStatusDialog
        actorId={actorId}
        user={statusUser}
        pending={pending}
        onCancel={() => setStatusUser(null)}
        onConfirm={confirmStatus}
      />
      {editor && (
        <AdminFormDialog
          admin={editor}
          onSaved={adminSaved}
          onClose={() => setEditor(null)}
        />
      )}
      {resetUser && (
        <ConfirmDialog
          open
          title="Send password reset?"
          description={`Request a password reset link for ${resetUser.email}. Any previous reset link will expire.`}
          confirmLabel="Send reset link"
          onConfirm={requestReset}
          onCancel={() => setResetUser(null)}
          pending={pending}
        />
      )}
    </div>
  );
}
