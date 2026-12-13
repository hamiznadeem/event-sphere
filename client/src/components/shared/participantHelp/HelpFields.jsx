import { FiSearch, FiCalendar, FiFilter, FiTag } from "react-icons/fi";
import { useCallback, useState } from "react";
import { expoChoices } from "../../../services/participantHelpService.js";
import FormField from "../../common/FormField.jsx";
import Select from "../../common/Select.jsx";
import Loader from "../../common/Loader.jsx";
import Pagination from "../../common/Pagination.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import { useParticipantResource } from "./useParticipantResource.js";

export const helpPanel =
  "min-w-0 space-y-5 wrap-anywhere rounded-[28px] bg-surface p-4 sm:p-6 [&_button]:rounded-full";
export const helpLink = "inline-link";
export const feedbackTypes = ["expo", "session", "exhibitor"];
export const feedbackStatuses = ["active", "hidden", "withdrawn"];
export const ticketStatuses = ["open", "in_progress", "resolved", "closed"];
export const ticketCategories = [
  "general",
  "account",
  "expo",
  "registration",
  "session",
  "booth",
  "exhibitor",
  "technical",
  "other",
];
export const objectId = (value) => /^[a-f\d]{24}$/i.test(value ?? "");
export const labelValue = (value) =>
  value === "expo"
    ? "Expo"
    : value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ");
export const optionsFor = (values) =>
  values.map((value) => ({ value, label: labelValue(value) }));

export function FilterField({ id, label, values, value, onChange }) {
  return (
    <FormField
      id={id}
      label={label}
      labelIcon={label === "Status" ? FiFilter : FiTag}
    >
      <Select
        placeholder="All"
        options={optionsFor(values)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

export function ExpoPicker({
  role,
  purpose,
  value,
  onChange,
  disabled,
  contact = false,
}) {
  const [page, setPage] = useState(1);
  const [publicOnly, setPublicOnly] = useState(false);
  const load = useCallback(
    () => expoChoices({ role, purpose, page, publicOnly }),
    [role, purpose, page, publicOnly],
  );
  const query = useParticipantResource(load);
  const items = (query.data?.records ?? []).filter((item) => item.id);
  if (value?.id && !items.some((item) => item.id === value.id))
    items.unshift(value);

  return (
    <div
      className={
        contact
          ? "ticket-expos grid min-w-0 gap-4 " +
            (role === "attendee" ? "sm:grid-cols-2" : "")
          : "ticket-expos space-y-3"
      }
    >
      {role === "attendee" && purpose === "support" && (
        <FormField
          id="support-expo-source"
          label="Find an Expo"
          labelIcon={FiSearch}
        >
          <Select
            value={publicOnly ? "public" : "mine"}
            disabled={disabled}
            options={[
              { value: "mine", label: "My registered Expos" },
              { value: "public", label: "Published Expos" },
            ]}
            onChange={(event) => {
              setPage(1);
              setPublicOnly(event.target.value === "public");
            }}
          />
        </FormField>
      )}
      <FormField
        id={purpose + "-expo"}
        labelIcon={FiCalendar}
        label={purpose === "support" ? "Expo (optional)" : "Expo"}
        required={purpose === "feedback"}
      >
        <Select
          value={value?.id || ""}
          disabled={disabled}
          placeholder={
            purpose === "support"
              ? contact
                ? "No Expo"
                : "No Expo (general support)"
              : "Select an Expo"
          }
          options={items.map((item) => ({ value: item.id, label: item.title }))}
          onChange={(event) =>
            onChange(
              items.find((item) => item.id === event.target.value) ?? null,
            )
          }
        />
      </FormField>
      {query.loading && <Loader label="Loading Expos" />}
      {!!query.error && (
        <ErrorState
          title="Could not load Expos"
          message={query.error}
          onRetry={query.refresh}
        />
      )}
      {!query.loading && !query.error && !items.length && (
        <p className="text-sm text-ink-secondary">
          {purpose === "support"
            ? "No Expos found. You can still send a general ticket."
            : "No Expos found in your participation history."}
        </p>
      )}
      {!disabled && (
        <Pagination
          page={page}
          totalPages={query.data?.pagination?.totalPages ?? 0}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}

export function HelpHeading({ id, icon: Icon, children, compose = false }) {
  return (
    <h2
      id={id}
      className="flex items-center gap-3 text-xl font-semibold tracking-tight sm:text-2xl"
    >
      <span
        className={`grid size-11 shrink-0 place-items-center rounded-full text-[var(--tile-text)] ${compose ? "bg-[var(--tile-blue)]" : "bg-[var(--tile-mint)]"}`}
      >
        <Icon size={21} aria-hidden="true" />
      </span>
      {children}
    </h2>
  );
}
