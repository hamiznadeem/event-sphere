import { FiBell } from "react-icons/fi";
import { useRef, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import Checkbox from "../../common/Checkbox.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from "../../../services/accountService.js";
import { getApiError } from "../../../services/api.js";
import useAccountSetting from "./useAccountSetting.js";

const fields = [
  {
    key: "eventReminders",
    label: "Expo reminders",
    help: "Reminders for Expos you are registered for.",
  },
  {
    key: "sessionReminders",
    label: "Session reminders",
    help: "Reminders for sessions you are registered for.",
  },
  {
    key: "bookmarkReminders",
    label: "Bookmark reminders",
    help: "Reminders for sessions you bookmarked.",
  },
  {
    key: "chatNotifications",
    label: "Chat notifications",
    help: "In-app alerts for new messages.",
  },
];

export default function NotificationPreferencesPanel() {
  const {
    value: preferences,
    setValue: setPreferences,
    loadError,
    retry,
  } = useAccountSetting(fetchNotificationPreferences);
  const [edits, setEdits] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  if (loadError)
    return (
      <ErrorState
        title="Preferences unavailable"
        message={loadError}
        onRetry={retry}
      />
    );
  if (!preferences) return <Loader label="Loading notification preferences" />;

  const changes = Object.fromEntries(
    Object.entries(edits).filter(([key, value]) => preferences[key] !== value),
  );

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current || !Object.keys(changes).length) return;
    submitting.current = true;
    setPending(true);
    setFeedback(null);
    try {
      setPreferences(await saveNotificationPreferences(changes));
      setEdits({});
      setFeedback({
        tone: "success",
        message: "Notification preferences saved.",
      });
    } catch (error) {
      setFeedback({ tone: "error", message: getApiError(error).message });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <section
      className="rounded-[28px] bg-surface p-5 sm:p-7"
      aria-labelledby="account-preferences-heading"
    >
      <h2
        id="account-preferences-heading"
        className="flex items-center gap-3 text-xl font-semibold tracking-tight"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-lavender)] text-[var(--tile-text)]">
          <FiBell aria-hidden="true" />
        </span>
        Notification preferences
      </h2>
      <form
        className="mt-5 space-y-4"
        onSubmit={handleSubmit}
        aria-busy={pending}
      >
        <fieldset
          className="grid min-w-0 gap-3 sm:grid-cols-2"
          disabled={pending}
        >
          <legend className="sr-only">Reminders and chat alerts</legend>
          {fields.map(({ key, label, help }) => (
            <div
              className="rounded-[20px] bg-app p-5 [&_input]:accent-action [&_label]:cursor-pointer [&_label]:font-semibold"
              key={key}
            >
              <Checkbox
                id={`preference-${key}`}
                label={label}
                className="font-semibold"
                checked={edits[key] ?? preferences[key]}
                aria-describedby={`preference-${key}-hint`}
                onChange={(event) => {
                  setEdits({ ...edits, [key]: event.target.checked });
                  setFeedback(null);
                }}
              />
              <p
                id={`preference-${key}-hint`}
                className="mt-1 pl-7 text-sm text-ink-secondary"
              >
                {help}
              </p>
            </div>
          ))}
        </fieldset>
        {feedback && (
          <Alert dynamic tone={feedback.tone}>
            {feedback.message}
          </Alert>
        )}
        <Button
          type="submit"
          className="rounded-full! px-6! max-sm:w-full"
          loading={pending}
          disabled={!Object.keys(changes).length}
        >
          Save preferences
        </Button>
      </form>
    </section>
  );
}
