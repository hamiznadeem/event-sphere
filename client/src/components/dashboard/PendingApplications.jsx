import { useEffect, useState } from "react";
import ApplicationDetails from "../admin/ApplicationDetails.jsx";
import Modal from "../common/Modal.jsx";
import { FiClipboard, FiRefreshCw } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext.jsx";
import { useRealtime } from "../../context/RealtimeContext.jsx";
import { listApplications } from "../../services/adminApplicationService.js";
import { getExpo } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
import { formatDate } from "../../utils/dateFormat.js";
import ApplicationActions from "../admin/ApplicationActions.jsx";
import Alert from "../common/Alert.jsx";
import Button from "../common/Button.jsx";
import Pagination from "../common/Pagination.jsx";
import SearchInput from "../common/SearchInput.jsx";
import Loader from "../common/Loader.jsx";

export default function PendingApplications({ onReviewed }) {
  const userId = useAuth()?.user?.id;
  const { notificationRevision } = useRealtime();
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    async function load() {
      const data = await listApplications({
        status: "pending",
        page,
        limit: 5,
        sort: "newest",
        ...(search.trim() && { search: search.trim() }),
      });
      if (!active) return;
      if (!data.applications.length && page > 1) {
        setPage(Math.max(1, data.pagination.totalPages));
        return;
      }
      // The admin list includes other organizers' Expos. Verify ownership once per Expo on this page.
      const ids = [...new Set(data.applications.map((item) => item.expo))];
      const expos = await Promise.all(
        ids.map((id) => getExpo(id).catch(() => null)),
      );
      if (active)
        setResult({
          ...data,
          unverified: ids.filter((_, index) => !expos[index]),
          owned: new Set(
            expos
              .filter((expo) => expo?.createdBy === userId)
              .map((expo) => expo.id),
          ),
        });
    }
    const timer = setTimeout(
      () =>
        load().catch((error) => {
          if (active) setResult({ error: getApiError(error).message });
        }),
      search ? 250 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [userId, page, search, refresh, notificationRevision]);

  if (!userId) return null;
  function reload() {
    setResult(null);
    setRefresh((value) => value + 1);
  }
  function handleDecision(item, action) {
    setSelected(null);
    const company = item.exhibitorDetails?.companyName || "Exhibitor";
    const booth = item.requestedBooth;
    const outcome =
      action === "reject"
        ? "rejected"
        : booth
          ? `approved and booth ${booth.boothNumber} allocated`
          : "approved";
    setFeedback({
      tone: "success",
      message: `${company} — application ${outcome}.`,
    });
    reload();
    onReviewed?.();
  }
  function changeSearch(value) {
    setSearch(value);
    setPage(1);
    setFeedback(null);
    if (value !== search || page !== 1) setResult(null);
  }
  return (
    <section
      aria-labelledby="pending-heading"
      className="min-w-0 space-y-4 rounded-[28px] bg-surface p-4 wrap-anywhere sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="pending-heading"
          className="flex items-center gap-2 text-xl font-semibold tracking-tight"
        >
          <FiClipboard aria-hidden="true" /> Pending applications
          {result?.pagination && (
            <span className="rounded-full bg-[var(--tile-lime)] px-2.5 py-1 text-sm text-[var(--tile-text)]">
              {result.pagination.totalApplications}
            </span>
          )}
        </h2>
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          <div className="min-w-0 flex-1">
            <SearchInput
              id="pending-search"
              label="Search pending applications"
              placeholder="Company or Expo"
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              onClear={() => changeSearch("")}
              maxLength={100}
            />
          </div>
          <Button
            variant="outline"
            className="rounded-full!"
            onClick={() => {
              setFeedback(null);
              reload();
            }}
            leadingIcon={<FiRefreshCw aria-hidden="true" />}
          >
            Refresh
          </Button>
        </div>
      </div>
      {feedback && (
        <Alert dynamic tone={feedback.tone}>
          {feedback.message}
        </Alert>
      )}
      {!result ? (
        <Loader label="Loading pending applications" />
      ) : result.error ? (
        <Alert dynamic tone="error">
          {result.error}
        </Alert>
      ) : !result.applications.length ? (
        <p className="text-sm text-ink-secondary">
          {search.trim()
            ? "No pending applications match your search."
            : "No applications are waiting for review."}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {result.applications.map((item) => {
              const company = item.exhibitorDetails?.companyName || "Exhibitor";
              const booth = item.requestedBooth;
              return (
                <li
                  key={item.id}
                  className="grid items-center gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-semibold">{company}</h3>
                    <p className="text-sm text-ink-secondary">
                      {item.expoDetails?.title || "Expo unavailable"} ·{" "}
                      {formatDate(item.createdAt)}
                    </p>
                    {booth && (
                      <span className="inline-block rounded-full bg-[var(--tile-blue)] px-3 py-1 text-xs font-semibold text-[var(--tile-text)]">
                        Booth {booth.boothNumber} · {booth.floorName}
                      </span>
                    )}
                    {item.purpose && (
                      <p className="line-clamp-2 text-sm text-ink-secondary">
                        {item.purpose}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      aria-haspopup="dialog"
                      onClick={() => setSelected(item)}
                    >
                      Details
                    </Button>
                    {result.owned.has(item.expo) ? (
                      <ApplicationActions
                        application={item}
                        applicationId={item.id}
                        onError={(message) => {
                          setFeedback(
                            message ? { tone: "error", message } : null,
                          );
                          if (message) reload();
                        }}
                        onReviewed={(_, action) => handleDecision(item, action)}
                      />
                    ) : (
                      <span className="text-sm text-ink-muted">
                        {result.unverified.includes(item.expo)
                          ? "Access check failed. Refresh to retry."
                          : "Expo creator only"}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            totalPages={result.pagination.totalPages}
            onPageChange={(value) => {
              setPage(value);
              setResult(null);
              setFeedback(null);
            }}
          />
        </>
      )}
      <Modal
        title="Application details"
        className="max-w-5xl!"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <ApplicationDetails
            key={selected.id}
            applicationId={selected.id}
            expoId={selected.expo}
            onDecision={handleDecision}
          />
        )}
      </Modal>
    </section>
  );
}
