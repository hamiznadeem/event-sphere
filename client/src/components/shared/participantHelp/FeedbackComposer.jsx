import { FiEdit3, FiTag, FiCrosshair } from "react-icons/fi";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../common/Alert.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import FormField from "../../common/FormField.jsx";
import Loader from "../../common/Loader.jsx";
import Pagination from "../../common/Pagination.jsx";
import Select from "../../common/Select.jsx";
import { getApiError } from "../../../services/api.js";
import {
  getExpoSchedule,
  listExpoExhibitors,
} from "../../../services/attendeeDiscoveryService.js";
import {
  ownFeedbackApi,
  sessionChoices,
} from "../../../services/participantHelpService.js";
import FeedbackForm from "./FeedbackForm.jsx";
import {
  ExpoPicker,
  feedbackTypes,
  helpPanel,
  HelpHeading,
  labelValue,
  optionsFor,
} from "./HelpFields.jsx";
import { useParticipantResource } from "./useParticipantResource.js";

async function loadTargets(expoId, expoEndDate, type, page) {
  if (type === "exhibitor") {
    const result = await listExpoExhibitors(expoId, { page, limit: 20 });
    return {
      records: result.exhibitors.map((item) => ({
        id: item.id,
        title: item.companyName,
      })),
      pagination: result.pagination,
    };
  }
  const registered = await sessionChoices(expoId, page);
  if (page !== 1 || (expoEndDate && Date.parse(expoEndDate) <= Date.now()))
    return registered;
  try {
    const schedule = await getExpoSchedule(expoId);
    const byId = new Map(registered.records.map((item) => [item.id, item]));
    for (const session of schedule.schedule.flatMap((day) => day.sessions)) {
      if (session.timing === "ended")
        byId.set(session.id, { id: session.id, title: session.title });
    }
    return { ...registered, records: [...byId.values()] };
  } catch (error) {
    if (error.response?.status === 404) return registered;
    throw error;
  }
}

function FeedbackTarget({ expo, type, value, setValue, disabled }) {
  const [page, setPage] = useState(1);
  const load = useCallback(
    () => loadTargets(expo.id, expo.endDate, type, page),
    [expo.id, expo.endDate, type, page],
  );
  const query = useParticipantResource(load);
  const options = (query.data?.records ?? []).map((item) => ({
    value: item.id,
    label: item.title,
  }));
  if (value && !options.some((item) => item.value === value))
    options.unshift({ value, label: "Selected " + type });
  return (
    <div className="account-form space-y-3">
      <FormField
        id="feedback-target"
        labelIcon={FiCrosshair}
        label={labelValue(type)}
        required
      >
        <Select
          options={options}
          placeholder={"Select a " + type}
          disabled={disabled}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </FormField>
      {query.loading && <Loader label="Loading feedback targets" />}
      {!!query.error && (
        <ErrorState
          title="Could not load targets"
          message={query.error}
          onRetry={query.refresh}
        />
      )}
      {!query.loading && !query.error && !options.length && (
        <p className="text-sm text-ink-secondary">
          No {type === "session" ? "ended sessions" : "approved exhibitors"}{" "}
          found for this Expo.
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

export default function FeedbackComposer({
  role,
  initialExpo,
  initialType,
  initialTarget,
}) {
  const navigate = useNavigate();
  const [expo, setExpo] = useState(initialExpo);
  const [type, setType] = useState(initialType);
  const [targetId, setTargetId] = useState(initialTarget);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const expoId = expo?.id;
  const targetReady = Boolean(expoId && (type === "expo" || targetId));
  const check = useCallback(
    () =>
      ownFeedbackApi.eligibility({
        feedbackType: type,
        expoId,
        ...(type === "session" && { sessionId: targetId }),
        ...(type === "exhibitor" && { exhibitorId: targetId }),
      }),
    [type, expoId, targetId],
  );
  const eligibility = useParticipantResource(targetReady ? check : null);
  const exhibitorId = role === "exhibitor" ? expo?.exhibitorId : null;
  const checkSummary = useCallback(
    () =>
      ownFeedbackApi.summary({
        feedbackType: "exhibitor",
        expoId,
        exhibitorId,
      }),
    [expoId, exhibitorId],
  );
  const summary = useParticipantResource(exhibitorId ? checkSummary : null);

  async function submit(values) {
    if (!eligibility.data?.eligible || pending) return;
    setPending(true);
    setError(null);
    try {
      const feedback = await ownFeedbackApi.create({
        ...values,
        feedbackType: type,
        expoId,
        ...(type === "session" && { sessionId: targetId }),
        ...(type === "exhibitor" && { exhibitorId: targetId }),
      });
      navigate("/" + role + "/feedback/" + feedback.id, {
        state: { created: true },
      });
    } catch (failure) {
      setError(getApiError(failure, ["rating", "comment"]));
      if ([403, 409].includes(failure.response?.status)) eligibility.refresh();
    } finally {
      setPending(false);
    }
  }
  return (
    <section
      className={helpPanel + " account-form"}
      aria-labelledby="feedback-compose-heading"
    >
      <HelpHeading id="feedback-compose-heading" icon={FiEdit3} compose>
        Write feedback
      </HelpHeading>
      {role === "attendee" && !expoId && (
        <p className="text-sm leading-relaxed text-ink-secondary">
          Choose an Expo you registered for, then rate the Expo, a session or an
          exhibitor.
        </p>
      )}
      <ExpoPicker
        purpose="feedback"
        role={role}
        value={expo}
        disabled={pending}
        onChange={(choice) => {
          setExpo(choice);
          setTargetId("");
          setError(null);
        }}
      />
      {role === "attendee" && (
        <FormField
          id="feedback-type"
          labelIcon={FiTag}
          label="What are you rating?"
        >
          <Select
            options={optionsFor(feedbackTypes)}
            disabled={pending}
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setTargetId("");
              setError(null);
            }}
          />
        </FormField>
      )}
      {expo && type !== "expo" && (
        <FeedbackTarget
          key={expo.id + type}
          expo={expo}
          type={type}
          value={targetId}
          disabled={pending}
          setValue={(id) => {
            setTargetId(id);
            setError(null);
          }}
        />
      )}
      {eligibility.loading && <Loader label="Checking feedback eligibility" />}
      {!!eligibility.error && (
        <ErrorState
          title="Could not check eligibility"
          message={eligibility.error}
          onRetry={eligibility.refresh}
        />
      )}
      {eligibility.data && !eligibility.data.eligible && (
        <Alert tone="info">
          {eligibility.data.hasExistingFeedback
            ? "You already have feedback for this target. Find it in Your feedback."
            : eligibility.data.reason ||
              "You are not eligible to rate this target."}
        </Alert>
      )}
      {error && (
        <Alert tone="error" dynamic>
          {error.message}
        </Alert>
      )}
      {eligibility.data?.eligible && (
        <FeedbackForm
          key={type + expoId + targetId}
          pending={pending}
          fieldErrors={error?.errors}
          submitLabel="Submit feedback"
          onSubmit={submit}
        />
      )}
      {exhibitorId && (
        <div className="space-y-2 rounded-2xl bg-surface-soft p-4">
          <h3 className="font-semibold">Your company ratings for this Expo</h3>
          {summary.loading && <Loader label="Loading company ratings" />}
          {!!summary.error && (
            <p role="status" className="text-sm text-ink-secondary">
              {summary.error}
            </p>
          )}
          {summary.data && (
            <p className="text-sm text-ink-secondary">
              {summary.data.totalRatings
                ? summary.data.averageRating +
                  " out of 5 · " +
                  summary.data.totalRatings +
                  (summary.data.totalRatings === 1 ? " rating" : " ratings")
                : "No published ratings yet."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
