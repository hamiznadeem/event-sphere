import Avatar from "../../common/Avatar.jsx";
import RecordsHeader from "./RecordsHeader.jsx";
import {
  FiUsers,
  FiUser,
  FiBriefcase,
  FiMail,
  FiPhone,
  FiEdit2,
  FiTrash2,
} from "react-icons/fi";
import { cleanPhone, isValidPhone } from "../../../utils/phone.js";
import { useEffect, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import Modal from "../../common/Modal.jsx";
import { getApiError } from "../../../services/api.js";
import {
  createStaff,
  deleteStaff,
  listStaff,
  updateStaff,
} from "../../../services/exhibitorRecordsService.js";

const blank = { name: "", designation: "", email: "", phone: "" };

export default function StaffPanel() {
  const [staff, setStaff] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [fieldErrors, setFieldErrors] = useState({});
  const [removeId, setRemoveId] = useState("");
  const [pending, setPending] = useState(false);

  async function refresh() {
    setStaff(await listStaff());
  }
  useEffect(() => {
    let active = true;
    listStaff()
      .then((records) => {
        if (active) setStaff(records);
      })
      .catch((failure) => {
        if (active) setLoadError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, []);

  function openForm(member = null) {
    setEditing(member || "new");
    setForm(
      member
        ? {
            name: member.name,
            designation: member.designation,
            email: member.email || "",
            phone: member.phone || "",
          }
        : blank,
    );
    setFieldErrors({});
    setError("");
  }

  async function saveStaff(event) {
    event.preventDefault();
    if (form.phone.trim() && !isValidPhone(form.phone)) {
      setFieldErrors({ phone: "Enter a phone number with 7 to 15 digits." });
      return;
    }
    setPending(true);
    setError("");
    setFieldErrors({});
    const fields = {
      name: form.name.trim(),
      designation: form.designation.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
    };
    try {
      if (editing === "new") await createStaff(fields);
      else await updateStaff(editing.id, fields);
      await refresh();
      setEditing(null);
      setNotice(
        editing === "new" ? "Staff member added." : "Staff member updated.",
      );
    } catch (failure) {
      const result = getApiError(failure, [
        "name",
        "designation",
        "email",
        "phone",
      ]);
      setError(result.message);
      setFieldErrors(result.errors);
    } finally {
      setPending(false);
    }
  }

  async function removeStaff() {
    setPending(true);
    setError("");
    try {
      await deleteStaff(removeId);
      await refresh();
      setRemoveId("");
      setNotice("Staff member removed.");
    } catch (failure) {
      setError(getApiError(failure).message);
      setRemoveId("");
    } finally {
      setPending(false);
    }
  }

  if (loadError)
    return (
      <ErrorState
        message={loadError}
        onRetry={() => window.location.reload()}
      />
    );
  if (!staff) return <Loader label="Loading company staff" />;

  return (
    <section className="space-y-4 wrap-anywhere" aria-label="Company staff">
      <RecordsHeader
        title="Company staff"
        icon={FiUsers}
        tone="bg-[var(--tile-lavender)]"
        count={staff.length}
        limit={20}
        action="Add staff member"
        onAdd={() => openForm()}
      >
        Keep your team’s contact details here. Staff records don’t create login
        accounts.
      </RecordsHeader>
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
      {staff.length === 0 ? (
        <EmptyState
          icon={<FiUsers />}
          title="No staff listed"
          description="Add a staff member when your team is ready."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {staff.map((member) => (
            <article
              key={member.id}
              className="flex min-w-0 flex-col gap-4 rounded-[28px] bg-surface p-5 sm:p-6"
            >
              <div className="flex items-center gap-3">
                <div className="shrink-0 [&>span]:bg-[var(--tile-lavender)]! [&>span]:text-[var(--tile-text)]!">
                  <Avatar name={member.name} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold tracking-tight">
                    {member.name}
                  </h3>
                  <p className="text-sm text-ink-secondary">
                    {member.designation}
                  </p>
                </div>
              </div>
              {(member.email || member.phone) && (
                <div className="space-y-2 text-sm text-ink-secondary">
                  {member.email && (
                    <p className="flex items-center gap-2">
                      <FiMail aria-hidden="true" className="shrink-0" />
                      {member.email}
                    </p>
                  )}
                  {member.phone && (
                    <p className="flex items-center gap-2">
                      <FiPhone aria-hidden="true" className="shrink-0" />
                      {member.phone}
                    </p>
                  )}
                </div>
              )}
              <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={<FiEdit2 aria-hidden="true" />}
                  className="rounded-full!"
                  onClick={() => openForm(member)}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  className="rounded-full! text-error!"
                  leadingIcon={<FiTrash2 aria-hidden="true" />}
                  size="sm"
                  onClick={() => setRemoveId(member.id)}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Modal
        className="max-w-lg! [&_button]:rounded-full!"
        open={Boolean(editing)}
        title={editing === "new" ? "Add staff member" : "Edit staff member"}
        onClose={() => {
          if (!pending) setEditing(null);
        }}
        footer={
          <>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button type="submit" form="staff-form" loading={pending}>
              Save
            </Button>
          </>
        }
      >
        <form
          id="staff-form"
          onSubmit={saveStaff}
          className="account-form space-y-4"
        >
          {error && (
            <Alert tone="error" dynamic>
              {error}
            </Alert>
          )}
          <FormField
            id="staff-name"
            labelIcon={FiUser}
            label="Name"
            required
            error={fieldErrors.name}
          >
            <Input
              placeholder="Full name"
              value={form.name}
              minLength={2}
              maxLength={100}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
            />
          </FormField>
          <FormField
            id="staff-designation"
            labelIcon={FiBriefcase}
            label="Designation"
            required
            error={fieldErrors.designation}
          >
            <Input
              placeholder="e.g. Sales representative"
              value={form.designation}
              minLength={2}
              maxLength={100}
              onChange={(event) =>
                setForm({ ...form, designation: event.target.value })
              }
            />
          </FormField>
          <FormField
            id="staff-email"
            labelIcon={FiMail}
            label="Email (optional)"
            error={fieldErrors.email}
          >
            <Input
              type="email"
              placeholder="name@company.com"
              value={form.email}
              maxLength={254}
              onChange={(event) =>
                setForm({ ...form, email: event.target.value })
              }
            />
          </FormField>
          <FormField
            id="staff-phone"
            labelIcon={FiPhone}
            label="Phone (optional)"
            hint="Use 7–15 digits."
            error={fieldErrors.phone}
          >
            <Input
              type="tel"
              inputMode="tel"
              placeholder="Enter phone number"
              value={form.phone}
              maxLength={40}
              onChange={(event) => {
                setForm({ ...form, phone: cleanPhone(event.target.value) });
                setFieldErrors({ ...fieldErrors, phone: "" });
              }}
            />
          </FormField>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(removeId)}
        title="Delete staff member?"
        description="This removes the staff record from your company profile."
        confirmLabel="Delete staff member"
        destructive
        pending={pending}
        onCancel={() => setRemoveId("")}
        onConfirm={removeStaff}
      />
    </section>
  );
}
