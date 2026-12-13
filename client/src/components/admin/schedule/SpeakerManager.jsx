import {
  FiUser,
  FiBriefcase,
  FiHome,
  FiMail,
  FiPhone,
  FiGlobe,
  FiLinkedin,
  FiAlignLeft,
  FiTag,
  FiImage,
  FiSearch,
  FiFilter,
  FiPlus,
} from "react-icons/fi";
import Avatar from "../../common/Avatar.jsx";
import { useEffect, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import Modal from "../../common/Modal.jsx";
import Pagination from "../../common/Pagination.jsx";
import Select from "../../common/Select.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import Textarea from "../../common/Textarea.jsx";
import { getApiError } from "../../../services/api.js";
import {
  changeSpeakerStatus,
  createSpeaker,
  deleteSpeaker,
  listSpeakers,
  removeSpeakerImage,
  updateSpeaker,
  uploadSpeakerImage,
} from "../../../services/adminScheduleService.js";

const empty = {
  name: "",
  designation: "",
  organization: "",
  biography: "",
  expertise: "",
  email: "",
  phone: "",
  website: "",
  linkedin: "",
};
const labelIcons = {
  name: FiUser,
  designation: FiBriefcase,
  organization: FiHome,
  email: FiMail,
  phone: FiPhone,
  website: FiGlobe,
  linkedin: FiLinkedin,
};
const labels = {
  name: "Name",
  designation: "Designation",
  organization: "Organization",
  email: "Email",
  phone: "Phone",
  website: "Website",
  linkedin: "LinkedIn profile",
};
export default function SpeakerManager() {
  const [speakers, setSpeakers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [editing, setEditing] = useState(null);
  const [fields, setFields] = useState(empty);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [file, setFile] = useState(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    listSpeakers({
      page,
      limit: 10,
      search: search || undefined,
      isActive: activeFilter || undefined,
      sort: "nameAsc",
    })
      .then((result) => {
        if (live) {
          setSpeakers(result.speakers);
          setPagination(result.pagination);
          setError("");
        }
      })
      .catch((failure) => {
        if (live) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [page, search, activeFilter, revision]);
  const refresh = () => setRevision((value) => value + 1);
  const open = (speaker = null) => {
    setEditing(speaker || {});
    setFields(
      speaker
        ? {
            ...empty,
            ...speaker,
            expertise: speaker.expertise?.join(", ") || "",
          }
        : empty,
    );
    setFormError("");
    setFile(null);
  };
  const set = (key, value) =>
    setFields((current) => ({ ...current, [key]: value }));
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError("");
    const body = {
      ...fields,
      expertise: fields.expertise
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    };
    for (const key of ["organization", "email", "phone", "website", "linkedin"])
      if (!body[key]) body[key] = null;
    try {
      const speaker = editing.id
        ? await updateSpeaker(editing.id, body)
        : await createSpeaker(body);
      if (file) await uploadSpeakerImage(speaker.id, file);
      setEditing(null);
      refresh();
    } catch (failure) {
      setFormError(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }
  async function confirmAction() {
    if (!confirm || busy) return;
    setBusy(true);
    setError("");
    try {
      if (confirm.action === "delete") await deleteSpeaker(confirm.speaker.id);
      else
        await changeSpeakerStatus(
          confirm.speaker.id,
          !confirm.speaker.isActive,
        );
      setConfirm(null);
      refresh();
    } catch (failure) {
      setError(getApiError(failure).message);
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  }
  async function removeImage() {
    if (!editing?.id || busy) return;
    setBusy(true);
    try {
      const updated = await removeSpeakerImage(editing.id);
      setEditing(updated);
      refresh();
    } catch (failure) {
      setFormError(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="account-form grid items-end gap-4 rounded-[28px] bg-surface p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_auto] [&>div]:min-w-0">
        <FormField
          id="speaker-search"
          label="Search speakers"
          labelIcon={FiSearch}
        >
          <Input
            type="search"
            placeholder="Search speakers"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="rounded-full!"
          />
        </FormField>
        <FormField
          id="speaker-status"
          label="Speaker status"
          labelIcon={FiFilter}
        >
          <Select
            value={activeFilter}
            options={[
              { value: "", label: "All statuses" },
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" },
            ]}
            onChange={(event) => {
              setActiveFilter(event.target.value);
              setPage(1);
            }}
            className="rounded-full!"
          />
        </FormField>
        <Button
          className="min-h-[50px]! sm:col-span-2 lg:col-span-1"
          leadingIcon={<FiPlus aria-hidden="true" />}
          onClick={() => open()}
        >
          Add speaker
        </Button>
      </div>
      {error && (
        <Alert tone="error" title="Speaker request failed">
          {error}
        </Alert>
      )}
      {loading ? (
        <Loader label="Loading speakers" />
      ) : speakers.length ? (
        <div className="space-y-3">
          {speakers.map((speaker) => (
            <article
              key={speaker.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-surface p-4"
            >
              <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                <span className="shrink-0 [&>span]:bg-[var(--tile-mint)]! [&>span]:text-[var(--tile-text)]!">
                  <Avatar name={speaker.name} />
                </span>
                <div className="space-y-1">
                  <h3 className="font-semibold">{speaker.name}</h3>
                  <p className="text-sm text-ink-secondary">
                    {speaker.designation}
                    {speaker.organization ? ` · ${speaker.organization}` : ""}
                  </p>
                  <StatusBadge
                    status={speaker.isActive ? "active" : "inactive"}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => open(speaker)}
                >
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirm({ speaker, action: "status" })}
                >
                  {speaker.isActive ? "Deactivate" : "Activate"}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirm({ speaker, action: "delete" })}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No speakers found"
          description="Add a speaker or change the filters."
        />
      )}
      <Pagination
        page={pagination.page || page}
        totalPages={pagination.totalPages || 1}
        onPageChange={setPage}
      />
      <Modal
        open={Boolean(editing)}
        title={editing?.id ? "Edit speaker" : "Add speaker"}
        onClose={() => {
          if (!busy) setEditing(null);
        }}
      >
        <form onSubmit={save} className="account-form space-y-4">
          {formError && (
            <Alert tone="error" title="Speaker could not be saved">
              {formError}
            </Alert>
          )}
          {Object.entries(labels).map(([key, label]) => (
            <FormField
              key={key}
              id={`speaker-${key}`}
              label={label}
              labelIcon={labelIcons[key]}
              required={["name", "designation"].includes(key)}
            >
              <Input
                value={fields[key] || ""}
                onChange={(event) => set(key, event.target.value)}
                disabled={busy}
              />
            </FormField>
          ))}
          <FormField
            id="speaker-bio"
            labelIcon={FiAlignLeft}
            label="Biography"
            required
          >
            <Textarea
              value={fields.biography}
              onChange={(event) => set("biography", event.target.value)}
              rows={4}
              disabled={busy}
            />
          </FormField>
          <FormField
            id="speaker-expertise"
            labelIcon={FiTag}
            label="Expertise, comma separated"
          >
            <Input
              value={fields.expertise}
              onChange={(event) => set("expertise", event.target.value)}
              disabled={busy}
            />
          </FormField>
          <FormField
            id="speaker-image"
            labelIcon={FiImage}
            label="Profile image"
          >
            <Input
              type="file"
              className="py-2 file:mr-3 file:rounded-full file:bg-surface-soft file:px-3 file:py-1 file:text-sm"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              disabled={busy}
            />
          </FormField>
          {editing?.profileImage && (
            <Button variant="outline" onClick={removeImage} disabled={busy}>
              Remove current image
            </Button>
          )}
          <div className="flex gap-2">
            <Button type="submit" loading={busy}>
              Save speaker
            </Button>
            <Button
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={busy}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm?.action === "delete"
            ? "Delete speaker?"
            : "Change speaker status?"
        }
        description="The server checks published sessions and existing references before allowing this change."
        destructive={confirm?.action === "delete"}
        pending={busy}
        onConfirm={confirmAction}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
