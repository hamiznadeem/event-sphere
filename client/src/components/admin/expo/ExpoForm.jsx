import FormSection from "../../common/FormSection.jsx";
import {
  FiType,
  FiAlignLeft,
  FiTag,
  FiMapPin,
  FiMap,
  FiHome,
  FiGlobe,
  FiCalendar,
  FiClock,
  FiUsers,
  FiCheckCircle,
  FiSave,
  FiFileText,
  FiFlag,
} from "react-icons/fi";
import Textarea from "../../common/Textarea.jsx";
import { useState } from "react";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Select from "../../common/Select.jsx";
import Button from "../../common/Button.jsx";
import Alert from "../../common/Alert.jsx";
import { getApiError } from "../../../services/api.js";
import { createExpo, updateExpo } from "../../../services/adminExpoService.js";
const basics = [
  ["title", "Title", FiType, "Expo name"],
  ["theme", "Theme", FiTag, "Technology, design or another theme"],
];
const locationFields = [
  ["venue", "Venue", FiHome, "Venue name"],
  ["address", "Address", FiMapPin, "Street and area"],
  ["city", "City", FiMap, "City name"],
  ["country", "Country", FiGlobe, "Country name"],
];
const textFields = [...basics, ...locationFields]
  .map(([field]) => field)
  .concat("description");

export default function ExpoForm({ expo, onSaved }) {
  const [fields, setFields] = useState(() => ({
    ...Object.fromEntries(
      textFields.map((field) => [field, expo?.[field] || ""]),
    ),
    startDate: expo?.startDate || "",
    endDate: expo?.endDate || "",
    registrationDeadline: expo?.registrationDeadline || "",
    timezone: expo?.timezone || "UTC",
    attendeeCapacity: expo?.attendeeCapacity ?? "",
    attendeeRegistrationOpen: expo?.attendeeRegistrationOpen ?? true,
  }));
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errors, setErrors] = useState({});
  const set = (field, value) =>
    setFields((current) => ({ ...current, [field]: value }));
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFeedback("");
    setErrors({});
    const body = {
      ...fields,
      attendeeCapacity:
        fields.attendeeCapacity === "" ? null : Number(fields.attendeeCapacity),
      registrationDeadline: fields.registrationDeadline || null,
    };
    try {
      const saved = expo
        ? await updateExpo(expo.id, body)
        : await createExpo(body);
      onSaved(saved);
    } catch (error) {
      const result = getApiError(error, [
        ...textFields,
        "startDate",
        "endDate",
        "registrationDeadline",
        "timezone",
        "attendeeCapacity",
      ]);
      setFeedback(result.message);
      setErrors(result.errors);
    } finally {
      setPending(false);
    }
  }

  function renderTextField([field, label, icon, placeholder]) {
    return (
      <FormField
        key={field}
        id={`expo-${field}`}
        label={label}
        labelIcon={icon}
        required
        error={errors[field]}
      >
        <Input
          value={fields[field]}
          placeholder={placeholder}
          onChange={(event) => set(field, event.target.value)}
          disabled={pending}
        />
      </FormField>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <FormSection
        title="Expo details"
        icon={FiFileText}
        tone="bg-[var(--tile-mint)]"
      >
        {basics.map(renderTextField)}
        <div className="account-form sm:col-span-2">
          <FormField
            id="expo-description"
            label="Description"
            labelIcon={FiAlignLeft}
            required
            error={errors.description}
          >
            <Textarea
              rows={4}
              placeholder="Describe the Expo and what visitors can expect."
              value={fields.description}
              onChange={(event) => set("description", event.target.value)}
              disabled={pending}
            />
          </FormField>
        </div>
      </FormSection>
      <FormSection
        title="Venue & location"
        icon={FiMapPin}
        tone="bg-[var(--tile-blue)]"
      >
        {locationFields.map(renderTextField)}
      </FormSection>
      <FormSection
        title="Dates & time"
        icon={FiCalendar}
        tone="bg-[var(--tile-lavender)]"
      >
        <p
          className="text-sm text-ink-secondary sm:col-span-2"
          id="expo-date-help"
        >
          Use an ISO date with Z for UTC or include the offset, e.g.{" "}
          <span className="font-medium text-ink wrap-anywhere">
            2027-01-10T10:00:00+05:00
          </span>
          .
        </p>
        {[
          ["startDate", "Start date and time"],
          ["endDate", "End date and time"],
          ["registrationDeadline", "Registration deadline"],
        ].map(([field, label]) => (
          <FormField
            key={field}
            id={`expo-${field}`}
            label={label}
            labelIcon={field === "registrationDeadline" ? FiFlag : FiCalendar}
            required={field !== "registrationDeadline"}
            error={errors[field]}
          >
            <Input
              value={fields[field]}
              aria-describedby="expo-date-help"
              placeholder="2027-01-10T10:00:00+05:00"
              onChange={(event) => set(field, event.target.value)}
              disabled={pending}
            />
          </FormField>
        ))}
        <FormField
          id="expo-timezone"
          label="Expo timezone"
          labelIcon={FiClock}
          hint="Use UTC or a timezone such as Asia/Karachi."
          error={errors.timezone}
        >
          <Input
            value={fields.timezone}
            onChange={(event) => set("timezone", event.target.value)}
            disabled={pending}
          />
        </FormField>
      </FormSection>
      <FormSection
        title="Registration"
        icon={FiUsers}
        tone="bg-[var(--tile-lime)]"
      >
        <FormField
          labelIcon={FiUsers}
          id="expo-capacity"
          label="Attendee capacity (optional)"
          error={errors.attendeeCapacity}
        >
          <Input
            type="number"
            placeholder="Unlimited"
            min="1"
            step="1"
            value={fields.attendeeCapacity}
            onChange={(event) => set("attendeeCapacity", event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="expo-registration"
          labelIcon={FiCheckCircle}
          label="Attendee registration"
        >
          <Select
            value={String(fields.attendeeRegistrationOpen)}
            options={[
              { value: "true", label: "Open" },
              { value: "false", label: "Closed" },
            ]}
            onChange={(event) =>
              set("attendeeRegistrationOpen", event.target.value === "true")
            }
            disabled={pending}
          />
        </FormField>
      </FormSection>
      {feedback && (
        <Alert tone="error" dynamic title="Expo could not be saved">
          {feedback}
        </Alert>
      )}
      <Button
        className="rounded-full! px-6! max-sm:w-full"
        leadingIcon={<FiSave aria-hidden="true" />}
        type="submit"
        loading={pending}
      >
        {expo ? "Save Expo" : "Create draft Expo"}
      </Button>
    </form>
  );
}
