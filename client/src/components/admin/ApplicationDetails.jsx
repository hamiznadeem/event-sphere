import ApplicationActions from "./ApplicationActions.jsx";
import DocumentPreview from "../common/DocumentPreview.jsx";
import DocumentName from "../common/DocumentName.jsx";
import IconButton from "../common/IconButton.jsx";
import {
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiGrid,
  FiFolder,
} from "react-icons/fi";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import PageHeader from "../common/PageHeader.jsx";
import Alert from "../common/Alert.jsx";
import Loader from "../common/Loader.jsx";
import ErrorState from "../common/ErrorState.jsx";
import StatusBadge from "../common/StatusBadge.jsx";
import {
  downloadApplicationDocument,
  getApplication,
} from "../../services/adminApplicationService.js";
import { getExpo } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";

export default function ApplicationDetails({
  expoId,
  applicationId,
  onDecision,
}) {
  const { user } = useAuth();
  const [application, setApplication] = useState(null);
  const [ownerId, setOwnerId] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([getApplication(applicationId), getExpo(expoId)])
      .then(([result, expo]) => {
        if (active) {
          if (result.expo !== expoId)
            setError("Application does not belong to this Expo.");
          else {
            setApplication(result);
            setOwnerId(expo.createdBy);
          }
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, applicationId]);
  async function download(file) {
    setFeedback("");
    try {
      const blob = await downloadApplicationDocument(
        application.exhibitor,
        file.id,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.originalName || "supporting-document";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setFeedback(getApiError(failure).message);
    }
  }
  if (error && !application) return <ErrorState message={error} />;
  if (!application) return <Loader label="Loading application" />;
  const dateLabel = (value) =>
    formatDate(value) + " · " + formatTime(value) + " UTC";
  const company = application.exhibitorDetails;
  const booth = application.requestedBooth;
  const canReview = ownerId === user?.id && application.status === "pending";
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      {!onDecision && (
        <>
          {" "}
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
            to={`/admin/expos/${expoId}/applications`}
          >
            <FiArrowLeft aria-hidden="true" />
            Back to applications
          </Link>
          <PageHeader
            title={company?.companyName || "Application review"}
            description={application.expoDetails?.title}
          />
        </>
      )}
      {onDecision && (
        <div>
          <h3 className="text-2xl font-semibold">
            {company?.companyName || "Exhibitor"}
          </h3>
          <p className="text-ink-secondary">{application.expoDetails?.title}</p>
        </div>
      )}
      {feedback && (
        <Alert dynamic tone="error" title="Request failed">
          {feedback}
        </Alert>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section
          className={
            onDecision
              ? "min-w-0 space-y-4"
              : "space-y-5 rounded-[28px] bg-surface p-5 sm:p-7"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl font-semibold">
              <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                <FiFileText aria-hidden="true" />
              </span>
              Application details
            </h2>
            <StatusBadge status={application.status} />
          </div>
          {booth && (
            <div className="flex items-start gap-3 rounded-[22px] bg-surface-soft p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--tile-lime)] text-[var(--tile-text)]">
                <FiGrid aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold">
                  Booth {booth.boothNumber} · {booth.floorName}
                </h3>
                <p className="mt-1 text-sm text-ink-secondary">
                  {application.status === "pending" &&
                    "Approval allocates this booth if it is still available. Rejection declines both the application and the booth request."}
                  {application.status === "approved" &&
                    "This booth was allocated when the application was approved."}
                  {application.status === "rejected" &&
                    "The application and booth request were rejected together."}
                  {application.status === "withdrawn" &&
                    "The exhibitor withdrew this application and booth request."}
                </p>
              </div>
            </div>
          )}
          <dl className="grid gap-x-5 text-sm sm:grid-cols-2">
            {[
              ["Purpose", application.purpose],
              ["Requirements", application.requirements || "None listed"],
              ["Company description", company?.companyDescription],
              ["Industry", company?.industry],
              ["Business email", company?.businessEmail],
              ["Business phone", company?.businessPhone],
              ["Website", company?.website],
              [
                "Location",
                [company?.address, company?.city, company?.country]
                  .filter(Boolean)
                  .join(", "),
              ],
              ["Submitted", dateLabel(application.createdAt)],
              [
                "Reviewed",
                application.reviewedAt
                  ? dateLabel(application.reviewedAt)
                  : "Not reviewed",
              ],
              ["Rejection reason", application.rejectionReason],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div
                  key={label}
                  className="border-t border-line py-4 sm:first:col-span-2 sm:[&:nth-child(2)]:col-span-2"
                >
                  <dt className="font-semibold">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-ink-secondary">
                    {value}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
        <aside
          className={
            onDecision
              ? "min-w-0 space-y-4 rounded-[24px] bg-surface-soft p-4"
              : "min-w-0 space-y-5 rounded-[28px] bg-surface p-5 sm:p-6"
          }
        >
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
              <FiFolder aria-hidden="true" />
            </span>
            Submitted documents
          </h2>
          {company?.documents?.length ? (
            <ul className="space-y-2">
              {company.documents.map((item) => (
                <li key={item.id} className="space-y-2">
                  <DocumentName document={item} />
                  <div className="flex items-center gap-2">
                    <DocumentPreview
                      file={item}
                      load={() =>
                        downloadApplicationDocument(
                          application.exhibitor,
                          item.id,
                        )
                      }
                    />
                    <IconButton
                      variant="outline"
                      className="shrink-0"
                      label={`Download ${item.originalName || item.fileName || item.title || "document"}`}
                      icon={<FiDownload aria-hidden="true" />}
                      onClick={() => download(item)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">
              No submitted documents are available.
            </p>
          )}
          {canReview && (
            <ApplicationActions
              application={application}
              applicationId={applicationId}
              onError={setFeedback}
              onReviewed={async (reviewed, action) => {
                if (onDecision) return onDecision(application, action);
                if (reviewed) setApplication({ ...application, ...reviewed });
                try {
                  setApplication(await getApplication(applicationId));
                } catch {
                  setFeedback(
                    "Decision saved. Reload to refresh the application details.",
                  );
                }
              }}
            />
          )}
          {!canReview && application.status === "pending" && (
            <p className="text-sm text-ink-muted">
              Only the Expo creator can review a pending application.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
