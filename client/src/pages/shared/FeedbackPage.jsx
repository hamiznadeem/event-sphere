import HelpHistory from "../../components/attendee/HelpHistory.jsx";
import { FiPlus, FiStar } from "react-icons/fi";
import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DataTable from "../../components/common/DataTable.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import FeedbackComposer from "../../components/shared/participantHelp/FeedbackComposer.jsx";
import {
  feedbackStatuses,
  feedbackTypes,
  FilterField,
  helpPanel,
  HelpHeading,
  objectId,
} from "../../components/shared/participantHelp/HelpFields.jsx";
import { useParticipantResource } from "../../components/shared/participantHelp/useParticipantResource.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { ownFeedbackApi } from "../../services/participantHelpService.js";

export default function FeedbackPage() {
  const { user } = useAuth();
  const role = user.role;
  const [params] = useSearchParams();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const requestedExpo = params.get("expoId");
  const initialExpo = objectId(requestedExpo)
    ? { id: requestedExpo, title: "Selected Expo" }
    : null;
  const requestedType = params.get("feedbackType");
  const initialType =
    role === "attendee" && feedbackTypes.includes(requestedType)
      ? requestedType
      : "expo";
  const requestedTarget = params.get(initialType + "Id");
  const initialTarget =
    initialExpo && objectId(requestedTarget) && initialType !== "expo"
      ? requestedTarget
      : "";

  const load = useCallback(
    () =>
      ownFeedbackApi.list({
        page,
        limit: 10,
        ...(status && { status }),
        ...(type && { feedbackType: type }),
      }),
    [page, status, type],
  );
  const query = useParticipantResource(load, "feedback");

  return (
    <div className="space-y-6">
      <PageMeta
        title="Feedback"
        description="Submit feedback and review your ratings."
      />
      <PageHeader
        title="Feedback"
        description="Rate an eligible experience and review what you’ve submitted."
        action={
          <a
            href="#compose"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90 xl:hidden"
          >
            <FiPlus aria-hidden="true" />
            Write feedback
          </a>
        }
      />
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,1fr)]">
        <section
          className={helpPanel + " participation-history"}
          aria-labelledby="my-feedback"
        >
          <HelpHeading id="my-feedback" icon={FiStar}>
            Your feedback
          </HelpHeading>
          <div className="account-form grid gap-4 sm:grid-cols-2 [&>div]:min-w-0">
            <FilterField
              id="feedback-status"
              label="Status"
              values={feedbackStatuses}
              value={status}
              onChange={(value) => {
                setPage(1);
                setStatus(value);
              }}
            />
            {role === "attendee" && (
              <FilterField
                id="feedback-list-type"
                label="Feedback type"
                values={feedbackTypes}
                value={type}
                onChange={(value) => {
                  setPage(1);
                  setType(value);
                }}
              />
            )}
          </div>
          {query.loading ? (
            <Loader label="Loading your feedback" />
          ) : query.error ? (
            <ErrorState message={query.error} onRetry={query.refresh} />
          ) : (
            <>
              {role === "attendee" ? (
                <HelpHistory
                  kind="feedback"
                  items={query.data?.feedback ?? []}
                />
              ) : (
                <DataTable
                  caption="Your submitted feedback"
                  rows={query.data?.feedback ?? []}
                  emptyMessage="No feedback matches these filters."
                  columns={[
                    {
                      key: "target",
                      header: "Target",
                      render: (row) =>
                        row.sessionTitle ||
                        row.exhibitorName ||
                        row.expoTitle ||
                        "Unavailable target",
                    },
                    {
                      key: "rating",
                      header: "Rating",
                      render: (row) => (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold">
                          <FiStar aria-hidden="true" />
                          {row.rating} / 5
                        </span>
                      ),
                    },
                    {
                      key: "status",
                      header: "Status",
                      render: (row) => <StatusBadge status={row.status} />,
                    },
                    {
                      key: "details",
                      header: "Details",
                      render: (row) => (
                        <Link
                          className="inline-flex items-center min-h-10 px-3 rounded-full bg-surface-soft text-sm font-semibold hover:bg-action hover:text-action-text"
                          to={"/" + role + "/feedback/" + row.id}
                        >
                          View feedback
                        </Link>
                      ),
                    },
                  ]}
                />
              )}
              <Pagination
                page={page}
                totalPages={query.data?.pagination?.totalPages ?? 0}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
        <div
          id="compose"
          tabIndex={-1}
          className={
            role === "attendee" && initialExpo
              ? "min-w-0 scroll-mt-24 max-xl:order-first"
              : "min-w-0 scroll-mt-24"
          }
        >
          <FeedbackComposer
            key={params.toString()}
            role={role}
            initialExpo={initialExpo}
            initialType={initialType}
            initialTarget={initialTarget}
          />
        </div>
      </div>
    </div>
  );
}
