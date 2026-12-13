import {
  FiType,
  FiTag,
  FiMapPin,
  FiMap,
  FiUsers,
  FiClock,
  FiCalendar,
  FiAlignLeft,
  FiSave,
  FiFileText,
  FiCheckSquare,
} from "react-icons/fi";
import FormSection from "../../common/FormSection.jsx";
import { useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Select from "../../common/Select.jsx";
import Textarea from "../../common/Textarea.jsx";
import { getApiError } from "../../../services/api.js";
import {
  createSession,
  updateSession,
} from "../../../services/adminScheduleService.js";
import { utcForApi, validOffsetDate } from "./sessionDates.js";

const types = [
  "seminar",
  "workshop",
  "keynote",
  "presentation",
  "panel",
  "networking",
  "other",
];
export default function SessionForm({ expoId, session, timezone, onSaved }) {
  const [fields, setFields] = useState({
    title: session?.title || "",
    description: session?.description || "",
    venue: session?.venue || "",
    sessionType: session?.sessionType || "seminar",
    startTime: session?.startTime || "",
    endTime: session?.endTime || "",
    capacity: session?.capacity ?? "",
    floorPlanId: session?.floorPlanId || "",
    registrationRequired: session?.registrationRequired ?? false,
  });
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errors, setErrors] = useState({});
  const set = (key, value) =>
    setFields((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const nextErrors = {};
    for (const key of ["startTime", "endTime"]) {
      if (!validOffsetDate(fields[key]))
        nextErrors[key] = "Enter a date and time with Z or a UTC offset.";
    }
    if (
      !Object.keys(nextErrors).length &&
      Date.parse(fields.endTime) <= Date.parse(fields.startTime)
    ) {
      nextErrors.endTime = "End must be after start.";
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setPending(true);
    setFeedback("");
    setErrors({});
    const body = {
      ...fields,
      startTime: utcForApi(fields.startTime),
      endTime: utcForApi(fields.endTime),
      capacity: Number(fields.capacity),
      floorPlanId: fields.floorPlanId || null,
    };
    if (!session) body.expoId = expoId;
    try {
      onSaved(
        session
          ? await updateSession(session.id, body)
          : await createSession(body),
      );
    } catch (error) {
      const result = getApiError(error, Object.keys(body));
      setFeedback(result.message);
      setErrors(result.errors);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormSection
        title="Session details"
        icon={FiFileText}
        tone="bg-[var(--tile-mint)]"
      >
        <FormField
          id="session-title"
          labelIcon={FiType}
          label="Title"
          required
          error={errors.title}
        >
          <Input
            placeholder="Session title"
            value={fields.title}
            maxLength={120}
            onChange={(event) => set("title", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="session-type"
          labelIcon={FiTag}
          label="Type"
          required
          error={errors.sessionType}
        >
          <Select
            value={fields.sessionType}
            options={types.map((value) => ({
              value,
              label: value[0].toUpperCase() + value.slice(1),
            }))}
            onChange={(event) => set("sessionType", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <div className="account-form sm:col-span-2">
          <FormField
            id="session-description"
            labelIcon={FiAlignLeft}
            label="Description"
            required
            error={errors.description}
          >
            <Textarea
              placeholder="What will attendees learn or experience?"
              value={fields.description}
              maxLength={3000}
              rows={5}
              onChange={(event) => set("description", event.target.value)}
              disabled={pending}
            />
          </FormField>
        </div>
      </FormSection>
      <FormSection
        title="Time & venue"
        icon={FiCalendar}
        tone="bg-[var(--tile-blue)]"
      >
        <p className="sm:col-span-2 text-sm text-ink-secondary">
          Expo timezone: <strong>{timezone}</strong>. Include the UTC offset,
          for example{" "}
          <span className="font-medium text-ink">
            2027-01-10T10:00:00+05:00
          </span>
          , or use Z for UTC.
        </p>
        <FormField
          id="session-start"
          labelIcon={FiClock}
          label="Start time with UTC offset"
          required
          error={errors.startTime}
        >
          <Input
            value={fields.startTime}
            placeholder="2027-01-10T10:00:00+05:00"
            onChange={(event) => set("startTime", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="session-end"
          labelIcon={FiClock}
          label="End time with UTC offset"
          required
          error={errors.endTime}
        >
          <Input
            value={fields.endTime}
            placeholder="2027-01-10T11:00:00+05:00"
            onChange={(event) => set("endTime", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="session-venue"
          labelIcon={FiMapPin}
          label="Venue"
          required
          error={errors.venue}
        >
          <Input
            placeholder="Room or hall name"
            value={fields.venue}
            maxLength={160}
            onChange={(event) => set("venue", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="session-floor"
          labelIcon={FiMap}
          label="Floor plan ID (optional)"
          error={errors.floorPlanId}
        >
          <Input
            placeholder="Enter a linked floor plan ID"
            value={fields.floorPlanId}
            onChange={(event) => set("floorPlanId", event.target.value)}
            disabled={pending}
          />
        </FormField>
      </FormSection>
      <FormSection
        title="Registration"
        icon={FiUsers}
        tone="bg-[var(--tile-lavender)]"
      >
        <FormField
          id="session-capacity"
          labelIcon={FiUsers}
          label="Capacity"
          required
          error={errors.capacity}
        >
          <Input
            type="number"
            min="1"
            max="100000"
            step="1"
            placeholder="Number of seats"
            value={fields.capacity}
            onChange={(event) => set("capacity", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="session-registration"
          label="Registration required"
          labelIcon={FiCheckSquare}
        >
          <Select
            value={String(fields.registrationRequired)}
            options={[
              { value: "false", label: "No" },
              { value: "true", label: "Yes" },
            ]}
            onChange={(event) =>
              set("registrationRequired", event.target.value === "true")
            }
            disabled={pending}
          />
        </FormField>
      </FormSection>
      {feedback && (
        <Alert tone="error" dynamic title="Session could not be saved">
          {feedback}
        </Alert>
      )}
      <Button
        className="rounded-full! max-sm:w-full"
        leadingIcon={<FiSave aria-hidden="true" />}
        type="submit"
        loading={pending}
      >
        {session ? "Save session" : "Create draft session"}
      </Button>
    </form>
  );
}
