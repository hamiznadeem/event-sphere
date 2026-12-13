import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiBriefcase,
  FiCalendar,
  FiCompass,
  FiGrid,
  FiMail,
  FiPhone,
  FiUser,
} from "react-icons/fi";
import { usePublicResource } from "../../../hooks/usePublicResource.js";
import { getRegistrationProfile } from "../../../services/attendeeRegistrationService.js";
import { getApiError } from "../../../services/api.js";
import { cleanPhone, isValidPhone } from "../../../utils/phone.js";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import Select from "../../common/Select.jsx";

const purposes = [
  { value: "networking", label: "Networking" },
  { value: "learning", label: "Learning" },
  { value: "business", label: "Business opportunities" },
  { value: "research", label: "Research" },
  { value: "other", label: "Other" },
];

export default function ExpoRegistrationForm({
  expoTitle,
  pending,
  onSubmit,
  onClose,
}) {
  const profile = usePublicResource(
    "registration-profile",
    getRegistrationProfile,
  );
  const [phone, setPhone] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  if (profile.isLoading) return <Loader label="Loading your details" />;
  if (profile.error)
    return (
      <ErrorState
        title="Could not load your details"
        message={getApiError(profile.error).message}
        onRetry={profile.reload}
      />
    );
  const { user, organization, jobTitle } = profile.data;

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const visit = {
      phone: data.get("phone").replace(/[ ()-]/g, ""),
      organization: data.get("organization").trim(),
      jobTitle: data.get("jobTitle").trim(),
      purpose: data.get("purpose"),
      acceptTerms: data.has("acceptTerms"),
    };
    const issues = {};
    if (!isValidPhone(visit.phone))
      issues.phone = "Enter a phone number with 7 to 15 digits.";
    if (!visit.purpose) issues.purpose = "Choose a purpose for your visit.";
    if (!visit.acceptTerms)
      issues.acceptTerms = "Accept the terms and privacy policy to continue.";
    setMessage("");
    setErrors(issues);
    if (Object.keys(issues).length) {
      event.currentTarget.elements.namedItem(Object.keys(issues)[0])?.focus();
      return;
    }
    try {
      await onSubmit(visit);
    } catch (error) {
      const failure = getApiError(error, Object.keys(visit));
      setMessage(failure.message);
      setErrors(failure.errors);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      {expoTitle && (
        <p className="flex items-center gap-3 text-lg font-semibold wrap-anywhere">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
            <FiCalendar aria-hidden="true" />
          </span>
          {expoTitle}
        </p>
      )}
      <fieldset
        disabled={pending}
        className="account-form grid min-w-0 gap-4 sm:grid-cols-2 [&>div]:min-w-0"
      >
        <FormField id="visit-name" label="Full name" labelIcon={FiUser}>
          <Input
            readOnly
            value={user.name}
            className="bg-surface-soft! text-ink-secondary!"
          />
        </FormField>
        <FormField id="visit-email" label="Email address" labelIcon={FiMail}>
          <Input
            type="email"
            readOnly
            value={user.email}
            className="bg-surface-soft! text-ink-secondary!"
          />
        </FormField>
        <FormField
          id="visit-phone"
          label="Phone number"
          labelIcon={FiPhone}
          required
          error={errors.phone}
        >
          <Input
            type="tel"
            name="phone"
            autoComplete="tel"
            maxLength={40}
            placeholder="+92 300 1234567"
            value={phone ?? cleanPhone(user.phone || "")}
            onChange={(event) => setPhone(cleanPhone(event.target.value))}
          />
        </FormField>
        <FormField
          id="visit-purpose"
          label="Purpose of visit"
          labelIcon={FiCompass}
          required
          error={errors.purpose}
        >
          <Select
            name="purpose"
            placeholder="Choose a purpose"
            options={purposes}
            defaultValue=""
          />
        </FormField>
        <FormField
          id="visit-organization"
          label="Company or university (optional)"
          labelIcon={FiGrid}
          error={errors.organization}
        >
          <Input
            name="organization"
            autoComplete="organization"
            maxLength={120}
            defaultValue={organization || ""}
            placeholder="Organization name"
          />
        </FormField>
        <FormField
          id="visit-job"
          label="Profession (optional)"
          labelIcon={FiBriefcase}
          error={errors.jobTitle}
        >
          <Input
            name="jobTitle"
            autoComplete="organization-title"
            maxLength={100}
            defaultValue={jobTitle || ""}
            placeholder="Student, designer…"
          />
        </FormField>
      </fieldset>
      <div className="space-y-3 rounded-[20px] bg-surface-soft p-4 text-sm">
        <p className="text-ink-secondary">
          This pass admits one attendee. The Expo organizer can see your details
          to manage your visit. You can cancel before the Expo starts. Book
          sessions separately.
        </p>
        <div className="flex items-start gap-2">
          <input
            id="visit-terms"
            type="checkbox"
            name="acceptTerms"
            required
            disabled={pending}
            aria-invalid={Boolean(errors.acceptTerms)}
            aria-describedby={errors.acceptTerms ? "terms-error" : undefined}
            className="mt-0.5 size-4 shrink-0 accent-action"
          />
          <label htmlFor="visit-terms" className="font-medium">
            I agree to these terms and the{" "}
            <Link
              to="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-link"
            >
              Privacy Policy<span className="sr-only"> (new tab)</span>
            </Link>
            .
          </label>
        </div>
        {errors.acceptTerms && (
          <p id="terms-error" className="text-error">
            {errors.acceptTerms}
          </p>
        )}
      </div>
      {message && (
        <Alert tone="error" dynamic>
          {message}
        </Alert>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          disabled={pending}
          variant="ghost"
          onClick={onClose}
          className="rounded-full!"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          loading={pending}
          trailingIcon={<FiArrowRight aria-hidden="true" />}
          className="rounded-full! px-5"
        >
          Confirm registration
        </Button>
      </div>
    </form>
  );
}
