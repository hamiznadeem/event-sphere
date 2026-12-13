import { downloadDocument } from "../../services/exhibitorRecordsService.js";
import DocumentPreview from "../../components/common/DocumentPreview.jsx";
import DocumentName from "../../components/common/DocumentName.jsx";
import FormField from "../../components/common/FormField.jsx";
import {
  FiArrowLeft,
  FiEdit3,
  FiSend,
  FiClipboard,
  FiBriefcase,
} from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import { getApiError } from "../../services/api.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { getCompanyProfile } from "../../services/exhibitorCompanyService.js";
import { participationApi } from "../../services/exhibitorParticipationService.js";
import ApplicationBoothPicker from "../../components/exhibitor/ApplicationBoothPicker.jsx";

import {
  useExpoLive,
  expoEvents,
  boothEvents,
} from "../../hooks/useExpoLive.js";

export default function ExpoApplicationPage() {
  const { expoId } = useParams();
  return <ExpoApplication key={expoId} expoId={expoId} />;
}

function ExpoApplication({ expoId }) {
  const navigate = useNavigate();
  const [expo, setExpo] = useState(null);
  const [company, setCompany] = useState(null);
  const [existing, setExisting] = useState(null);
  const [purpose, setPurpose] = useState("");
  const [requirements, setRequirements] = useState("");
  const [choice, setChoice] = useState(null);
  const [submissionError, setSubmissionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(0);

  useExpoLive(expoId, () => setRefresh((value) => value + 1), {
    events: [...expoEvents, ...boothEvents],
  });
  useEffect(() => {
    let active = true;
    Promise.all([
      participationApi.getExpo(expoId).catch((failure) => {
        // A private application can outlive the public Expo listing.
        if (failure.response?.status === 404) return null;
        throw failure;
      }),
      getCompanyProfile().catch((failure) => {
        if (failure.response?.status === 404) return null;
        throw failure;
      }),
      participationApi
        .listApplications({ expoId, page: 1, limit: 10 })
        .catch((failure) => {
          if (failure.response?.status === 404) return { applications: [] };
          throw failure;
        }),
    ])
      .then(([expoRecord, profile, own]) => {
        if (!active) return;
        setExpo(expoRecord);
        setCompany(profile);
        setExisting(own.applications?.[0] || null);
        setNow(Date.now());
        setError(
          expoRecord || own.applications?.length
            ? ""
            : "This Expo is no longer available.",
        );
      })
      .catch((failure) => active && setError(getApiError(failure).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [expoId, refresh]);

  const open =
    expo &&
    new Date(expo.startDate).getTime() > now &&
    (!expo.registrationDeadline ||
      new Date(expo.registrationDeadline).getTime() > now);
  const documents = company?.documents || [];
  const ready = open && company && documents.length > 0 && !existing;

  async function submit(event) {
    event.preventDefault();
    if (pending || !ready || !choice) return;
    setSubmissionError("");
    const nextErrors = {};
    if (purpose.trim().length < 2 || purpose.trim().length > 1000)
      nextErrors.purpose = "Use 2 to 1000 characters.";
    if (requirements.trim().length > 1000)
      nextErrors.requirements = "Use at most 1000 characters.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setPending(true);
    try {
      await participationApi.submitApplication({
        expoId,
        purpose: purpose.trim(),
        ...(choice.id ? { boothId: choice.id } : {}),
        ...(requirements.trim() ? { requirements: requirements.trim() } : {}),
      });
      navigate("/exhibitor/applications?view=mine", {
        state: { submitted: true, boothNumber: choice.boothNumber },
      });
    } catch (failure) {
      const result = getApiError(failure, [
        "purpose",
        "requirements",
        "boothId",
      ]);
      setSubmissionError(result.errors.boothId || result.message);
      setFieldErrors(result.errors);
      if ([404, 409].includes(failure.response?.status)) {
        setChoice(null);
        setRefresh((value) => value + 1);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5 wrap-anywhere">
      <PageMeta
        title={existing ? "Your Expo application" : "Apply to Expo"}
        description="Exhibitor Expo application"
      />
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
        to={
          existing
            ? "/exhibitor/applications?view=mine"
            : "/exhibitor/applications"
        }
      >
        <FiArrowLeft aria-hidden="true" />
        {existing ? "My applications" : "Find Expos"}
      </Link>
      <PageHeader
        title={
          existing
            ? expo?.title ||
              existing.expoDetails?.title ||
              "Your Expo application"
            : expo
              ? `Apply to ${expo.title}`
              : "Expo application"
        }
        description={
          existing
            ? company?.companyName || "Your Expo application"
            : "Choose an available booth and send one application to the organizer."
        }
      />
      {existing && (
        <div className="space-y-3 rounded-[28px] bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-semibold tracking-tight">
              Application status
            </h2>
            <StatusBadge status={existing.status} />
          </div>
          {existing.requestedBooth && (
            <p className="font-semibold">
              Requested booth {existing.requestedBooth.boothNumber} ·{" "}
              {existing.requestedBooth.floorName}
            </p>
          )}
          {existing.status === "pending" && (
            <p>
              {existing.requestedBooth
                ? "The organizer will review your application and booth together. The booth is not held while you wait."
                : "The organizer will review your application. Check back here for their decision."}
            </p>
          )}
          {existing.status === "approved" && expo && (
            <Link
              className="inline-flex min-h-11 items-center rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
              to={`/exhibitor/booths?expoId=${expoId}`}
            >
              {existing.requestedBooth ? "View my booth" : "Browse booths"}
            </Link>
          )}
          {existing.status === "rejected" && (
            <>
              {existing.rejectionReason && (
                <Alert tone="warning" title="Organizer feedback">
                  <p className="whitespace-pre-wrap">
                    {existing.rejectionReason}
                  </p>
                </Alert>
              )}
              <Link className="action-link" to="/exhibitor/applications">
                Explore other Expos
              </Link>
            </>
          )}
          {!expo && (
            <p className="text-sm text-ink-secondary">
              This Expo is no longer publicly listed.
            </p>
          )}
        </div>
      )}
      {error && (
        <ErrorState
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      )}
      {loading ? (
        <p role="status">Loading application details…</p>
      ) : (
        expo && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-5">
              {expo.bannerImage && (
                <img
                  className="max-h-72 w-full rounded-[28px] object-cover"
                  src={expoImageUrl(expo.bannerImage)}
                  alt=""
                />
              )}
              <div className="rounded-[28px] bg-surface p-5 sm:p-6">
                <p className="text-sm font-semibold text-ink-secondary">
                  {expo.theme} · {expo.city}
                </p>
                <p className="mt-2 text-sm text-ink-secondary">
                  {expo.venue}, {expo.country}
                </p>
                <p className="mt-2 text-sm text-ink-secondary">
                  Starts {new Date(expo.startDate).toLocaleString()}
                </p>
                {!existing && expo.registrationDeadline && (
                  <p className="mt-1 text-sm text-ink-secondary">
                    Apply by{" "}
                    {new Date(expo.registrationDeadline).toLocaleString()}
                  </p>
                )}
                <p className="mt-4 whitespace-pre-wrap">{expo.description}</p>
                {["pending", "approved"].includes(existing?.status) && (
                  <Link
                    className="action-link mt-4"
                    to={`/exhibitor/messages?start=exhibitor_organizer&expoId=${expoId}`}
                  >
                    Contact Expo organizer
                  </Link>
                )}
              </div>
              {ready && (
                <ApplicationBoothPicker
                  expoId={expoId}
                  refresh={refresh}
                  choice={choice}
                  onChoice={setChoice}
                  pending={pending}
                />
              )}
            </div>
            <div className="min-w-0 space-y-5">
              {existing ? (
                <div className="space-y-3 rounded-[28px] bg-surface p-5 sm:p-6">
                  <h2 className="text-xl font-semibold tracking-tight">
                    Your submission
                  </h2>
                  <p className="whitespace-pre-wrap">{existing.purpose}</p>
                  {existing.requirements && (
                    <p className="whitespace-pre-wrap text-sm text-ink-secondary">
                      Requirements: {existing.requirements}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-[28px] bg-surface p-5 sm:p-6">
                  <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                      <FiBriefcase aria-hidden="true" />
                    </span>
                    Company readiness
                  </h2>
                  {company ? (
                    <>
                      <p className="mt-2 text-sm">{company.companyName}</p>
                      <p className="text-sm text-ink-secondary">
                        {documents.length} supporting{" "}
                        {documents.length === 1 ? "document" : "documents"} on
                        your company profile.
                      </p>
                      {documents.length ? (
                        <ul className="mt-3 space-y-2 text-sm">
                          {documents.map((document) => (
                            <li
                              key={document.id}
                              className="flex items-start gap-2"
                            >
                              <DocumentName document={document} />
                              <DocumentPreview
                                compact
                                file={document}
                                load={() => downloadDocument(document.id)}
                              />
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <Link
                          className="action-link mt-3"
                          to="/exhibitor/profile"
                        >
                          Upload a supporting document
                        </Link>
                      )}
                    </>
                  ) : (
                    <Link className="action-link mt-3" to="/exhibitor/profile">
                      Create your company profile first
                    </Link>
                  )}
                  <p className="mt-3 text-xs text-ink-muted">
                    All current company documents will be included with your
                    application.
                  </p>
                </div>
              )}
              {!existing && !open && (
                <Alert tone="warning">
                  Applications are closed for this Expo.
                </Alert>
              )}
              {ready && (
                <form
                  onSubmit={submit}
                  className="account-form space-y-4 rounded-[28px] bg-surface p-5 sm:p-6"
                >
                  <h2 className="text-xl font-semibold">Application</h2>
                  <FormField
                    id="application-purpose"
                    label="Purpose"
                    required
                    labelIcon={FiEdit3}
                    error={fieldErrors.purpose}
                  >
                    <Textarea
                      value={purpose}
                      maxLength={1000}
                      placeholder="What would you like to showcase at this Expo?"
                      onChange={(event) => setPurpose(event.target.value)}
                    />
                  </FormField>
                  <FormField
                    id="application-requirements"
                    label="Requirements (optional)"
                    labelIcon={FiClipboard}
                    error={fieldErrors.requirements}
                  >
                    <Textarea
                      value={requirements}
                      maxLength={1000}
                      placeholder="Power, equipment or space requirements"
                      onChange={(event) => setRequirements(event.target.value)}
                    />
                  </FormField>
                  {submissionError && (
                    <Alert tone="error" dynamic>
                      {submissionError}
                    </Alert>
                  )}
                  <p className="text-sm font-medium" aria-live="polite">
                    {choice?.id
                      ? `Requesting booth ${choice.boothNumber} · ${choice.floorName}`
                      : choice?.applicationOnly
                        ? "Application only · No booth requested"
                        : "Choose an available booth before submitting."}
                  </p>
                  {!choice?.applicationOnly && (
                    <a href="#booth-selection" className="action-link">
                      {choice?.id ? "Change booth" : "Go to booth selection"}
                    </a>
                  )}
                  <Button
                    type="submit"
                    className="w-full rounded-full!"
                    leadingIcon={<FiSend aria-hidden="true" />}
                    loading={pending}
                    disabled={!choice}
                  >
                    Submit application
                  </Button>
                </form>
              )}
            </div>
          </div>
        )
      )}
    </section>
  );
}
