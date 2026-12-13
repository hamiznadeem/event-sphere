import { useEffect, useState } from "react";
import { getOwnExpoAnalytics } from "../../services/exhibitorCompanyService.js";
import { participationApi } from "../../services/exhibitorParticipationService.js";
import { getApiError } from "../../services/api.js";
import EmptyState from "../common/EmptyState.jsx";
import ErrorState from "../common/ErrorState.jsx";
import Loader from "../common/Loader.jsx";
import Pagination from "../common/Pagination.jsx";
import Select from "../common/Select.jsx";
import StatusBadge from "../common/StatusBadge.jsx";

export default function OwnExpoAnalytics() {
  const [page, setPage] = useState(1);
  const [optionResult, setOptionResult] = useState(null);
  const [optionsError, setOptionsError] = useState("");
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [expoId, setExpoId] = useState("");
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState("");
  const [reportRetry, setReportRetry] = useState(0);

  useEffect(() => {
    let active = true;
    participationApi.listApplications({ page, limit: 20 }).then(
      (result) => {
        if (active) setOptionResult(result);
      },
      (failure) => {
        if (active) setOptionsError(getApiError(failure).message);
      },
    );
    return () => {
      active = false;
    };
  }, [page, optionsRetry]);

  useEffect(() => {
    if (!expoId) return;
    let active = true;
    getOwnExpoAnalytics(expoId).then(
      (result) => {
        if (active) setReport(result);
      },
      (failure) => {
        if (active) setReportError(getApiError(failure).message);
      },
    );
    return () => {
      active = false;
    };
  }, [expoId, reportRetry]);

  const options = (optionResult?.applications || [])
    .filter(({ expo, expoDetails }) => expo && expoDetails?.title)
    .map(({ expo, expoDetails }) => ({
      value: expo,
      label: expoDetails.title,
    }));

  function chooseExpo(value) {
    setReport(null);
    setReportError("");
    setExpoId(value);
  }

  function choosePage(value) {
    if (value === page) return;
    chooseExpo("");
    setOptionResult(null);
    setOptionsError("");
    setPage(value);
  }

  return (
    <section
      aria-labelledby="own-expo-analytics"
      className="account-form space-y-4 rounded-[28px] bg-surface p-5 sm:p-7"
    >
      <h2 id="own-expo-analytics" className="text-xl font-semibold">
        Your Expo analytics
      </h2>
      <p className="text-sm text-ink-secondary">
        Choose an Expo from your application history to see your participation
        and digital engagement.
      </p>
      {optionsError ? (
        <ErrorState
          title="Expo history unavailable"
          message={optionsError}
          onRetry={() => {
            setOptionsError("");
            setOptionsRetry((value) => value + 1);
          }}
        />
      ) : !optionResult ? (
        <Loader label="Loading your Expo history" />
      ) : (
        <>
          {options.length ? (
            <label className="grid min-w-0 max-w-md gap-2 text-sm font-medium">
              Expo for analytics
              <Select
                options={options}
                placeholder="Choose an Expo"
                value={expoId}
                onChange={(event) => chooseExpo(event.target.value)}
              />
            </label>
          ) : (
            <EmptyState title="No Expos in this page of your history" />
          )}
          <Pagination
            page={optionResult.pagination.currentPage}
            totalPages={optionResult.pagination.totalPages}
            onPageChange={choosePage}
          />
        </>
      )}
      {expoId &&
        (reportError ? (
          <ErrorState
            title="Expo analytics unavailable"
            message={reportError}
            onRetry={() => {
              setReportError("");
              setReportRetry((value) => value + 1);
            }}
          />
        ) : report ? (
          <div className="space-y-3 rounded-2xl bg-surface-soft p-4">
            <h3 className="text-lg font-semibold">{report.expo.title}</h3>
            <p className="text-sm text-ink-secondary">
              {report.period.fromDate} to {report.period.toDate} (
              {report.period.timezone})
            </p>
            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt>Application</dt>
                <dd className="mt-1">
                  <StatusBadge status={report.applicationStatus} />
                </dd>
              </div>
              <div>
                <dt>Latest reservation</dt>
                <dd className="mt-1">
                  {report.latestReservationStatus ? (
                    <StatusBadge status={report.latestReservationStatus} />
                  ) : (
                    "No reservation"
                  )}
                </dd>
              </div>
              <div>
                <dt>Currently allocated booth</dt>
                <dd className="mt-1 font-semibold">
                  {report.hasAllocatedBooth ? "Yes" : "No"}
                </dd>
              </div>
              <div>
                <dt>Digital booth views during this period</dt>
                <dd className="mt-1 font-semibold">
                  {report.attributedDigitalViews}
                </dd>
              </div>
              <div>
                <dt>Conversations started during this period</dt>
                <dd className="mt-1 font-semibold">
                  {report.conversationsDuringPeriod}
                </dd>
              </div>
              <div>
                <dt>Received feedback</dt>
                <dd className="mt-1 font-semibold">
                  {report.receivedFeedback.totalRatings
                    ? `${report.receivedFeedback.averageRating}/5 (${report.receivedFeedback.totalRatings} total ratings)`
                    : "No ratings"}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <Loader label="Loading your Expo analytics" />
        ))}
    </section>
  );
}
