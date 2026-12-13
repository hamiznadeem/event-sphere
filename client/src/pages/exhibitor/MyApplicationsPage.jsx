import {
  FiArrowUpRight,
  FiCalendar,
  FiSearch,
  FiFilter,
  FiList,
} from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import ExpoImage from "../../components/expo/ExpoImage.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import Input from "../../components/common/Input.jsx";
import Select from "../../components/common/Select.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { getApiError } from "../../services/api.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { participationApi } from "../../services/exhibitorParticipationService.js";

const statuses = ["pending", "approved", "rejected", "withdrawn"];

export default function MyApplicationsPage() {
  const [params] = useSearchParams();
  const mine = params.get("view") === "mine";
  const title = mine ? "My applications" : "Find Expos";
  const description = mine
    ? "Track your submissions, review decisions and manage booth requests."
    : "Choose an upcoming Expo to apply for a booth.";
  return (
    <section className="space-y-5 wrap-anywhere">
      <PageMeta title={title} description={description} />
      <PageHeader
        title={title}
        description={description}
        action={
          <Link
            to={
              mine
                ? "/exhibitor/applications"
                : "/exhibitor/applications?view=mine"
            }
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
          >
            {mine ? (
              <FiSearch aria-hidden="true" />
            ) : (
              <FiList aria-hidden="true" />
            )}
            {mine ? "Find Expos" : "My applications"}
          </Link>
        }
      />
      {mine ? <ApplicationHistory /> : <ExpoDiscovery />}
    </section>
  );
}

// Discovery also uses the first page to identify existing submissions on Expo cards.
function useApplications(page = 1, status = "") {
  const [response, setResponse] = useState(null);
  const [revision, setRevision] = useState(0);
  const request = [page, status, revision].join(":");

  useEffect(() => {
    let active = true;
    participationApi
      .listApplications({ page, limit: 10, ...(status ? { status } : {}) })
      .then((result) => {
        if (active) setResponse({ request, result });
      })
      .catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 404) {
          setResponse({
            request,
            result: { applications: [], pagination: { totalPages: 0 } },
          });
        } else setResponse({ request, error: getApiError(failure).message });
      });
    return () => {
      active = false;
    };
  }, [page, status, request]);

  const historyLoading = response?.request !== request;
  return {
    result: historyLoading ? null : response.result,
    historyError: historyLoading ? "" : response.error,
    historyLoading,
    refresh: () => setRevision((value) => value + 1),
  };
}

function ExpoDiscovery() {
  const { result } = useApplications();
  const [search, setSearch] = useState("");
  const [expoPage, setExpoPage] = useState(1);
  const [expos, setExpos] = useState(null);
  const [expoPagination, setExpoPagination] = useState(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [discoveryError, setDiscoveryError] = useState("");
  const [discoveryRefresh, setDiscoveryRefresh] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      participationApi
        .listExpos({
          timing: "upcoming",
          page: expoPage,
          limit: 6,
          sort: "startDateAsc",
          ...(search.trim() ? { search: search.trim() } : {}),
        })
        .then((available) => {
          if (!active) return;
          setExpos(available.expos);
          setExpoPagination(available.pagination);
          setNow(Date.now());
          setDiscoveryError("");
        })
        .catch(
          (failure) =>
            active && setDiscoveryError(getApiError(failure).message),
        )
        .finally(() => active && setDiscoveryLoading(false));
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [expoPage, search, discoveryRefresh]);

  function changeSearch(value) {
    if (value === search && expoPage === 1) return;
    setDiscoveryError("");
    setDiscoveryLoading(true);
    setSearch(value);
    setExpoPage(1);
  }

  const discover = expos || [];
  return (
    <div className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 [&>div]:min-w-0 [&>div:last-child]:w-full md:[&>div:last-child]:max-w-xs">
        <div>
          <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight sm:text-2xl">
            <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
              <FiCalendar aria-hidden="true" />
            </span>
            Upcoming Expos
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Open an Expo to choose a booth, apply or check your status.
          </p>
        </div>
        <div className="account-form">
          <FormField
            id="available-expos-search"
            label="Search upcoming Expos"
            labelIcon={FiSearch}
          >
            <Input
              type="search"
              placeholder="Search by keyword"
              value={search}
              maxLength={100}
              onChange={(event) => changeSearch(event.target.value)}
            />
          </FormField>
        </div>
      </div>
      {discoveryError ? (
        <ErrorState
          title="Upcoming Expos unavailable"
          message={discoveryError}
          onRetry={() => {
            setDiscoveryError("");
            setDiscoveryLoading(true);
            setDiscoveryRefresh((value) => value + 1);
          }}
        />
      ) : discoveryLoading ? (
        <p role="status">Loading Expos…</p>
      ) : discover.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {discover.map((expo) => (
            <article
              key={expo.id}
              className="group relative flex min-w-0 flex-col rounded-[32px] bg-surface p-1.5"
            >
              <ExpoImage
                src={expoImageUrl(expo.bannerImage)}
                alt={expo.title + " banner"}
                className="aspect-[5/3]!"
              />
              <div className="flex flex-1 flex-col items-start gap-2 px-4 pt-4 pb-3">
                <p className="text-xs font-semibold text-[var(--es-chart-secondary)]">
                  {expo.theme}
                </p>
                <h3 className="text-lg font-semibold">{expo.title}</h3>
                <p className="mb-2 text-sm text-ink-secondary">
                  {expo.city} · {new Date(expo.startDate).toLocaleDateString()}
                </p>
                {expo.registrationDeadline &&
                  new Date(expo.registrationDeadline).getTime() <= now && (
                    <p className="text-xs text-warning">Applications closed</p>
                  )}
                <Link
                  className="mt-auto inline-flex items-center gap-2 rounded-full bg-surface-soft px-4 py-2 group-hover:bg-action group-hover:text-action-text text-sm font-semibold after:absolute after:inset-0 after:rounded-[32px] focus-visible:after:ring-2 focus-visible:after:ring-accent"
                  to={`/exhibitor/applications/${expo.id}`}
                >
                  {result?.applications?.some((item) => item.expo === expo.id)
                    ? "View application"
                    : result?.pagination?.totalPages === 1 &&
                        (!expo.registrationDeadline ||
                          new Date(expo.registrationDeadline).getTime() > now)
                      ? "Apply & choose booth"
                      : "Review Expo"}{" "}
                  <FiArrowUpRight aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-secondary">
          No eligible upcoming Expos match this search.
        </p>
      )}
      {!discoveryError && (
        <div className="mt-4">
          <Pagination
            page={expoPage}
            totalPages={expoPagination?.totalPages || 1}
            onPageChange={(value) => {
              if (value === expoPage) return;
              setDiscoveryLoading(true);
              setExpoPage(value);
            }}
          />
        </div>
      )}
    </div>
  );
}

function ApplicationHistory() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const status = params.get("status") || "";
  const [selected, setSelected] = useState(null);
  const [confirmId, setConfirmId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { result, historyLoading, historyError, refresh } = useApplications(
    page,
    status,
  );

  function changeFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    if (params.toString() === next.toString()) return;
    setSelected(null);
    setParams(next);
  }

  const detailsPanel = useRef(null);
  const detailsButton = useRef(null);

  useEffect(() => {
    if (selected) detailsPanel.current?.focus();
  }, [selected]);

  function closeDetails() {
    setSelected(null);
    detailsButton.current?.focus();
  }

  async function showDetails(id, button) {
    detailsButton.current = button;
    setError("");
    try {
      setSelected(await participationApi.getApplication(id));
    } catch (failure) {
      setError(getApiError(failure).message);
    }
  }

  async function withdraw() {
    if (pending || !confirmId) return;
    setPending(true);
    try {
      await participationApi.withdrawApplication(confirmId);
      setSelected(null);
      setConfirmId("");
      setNotice("Application withdrawn.");
    } catch (failure) {
      setConfirmId("");
      setError(getApiError(failure).message);
    } finally {
      setPending(false);
      refresh();
    }
  }

  return (
    <>
      {(notice || location.state?.submitted) && (
        <Alert tone="success" dynamic>
          {notice ||
            (location.state?.boothNumber
              ? `Application and booth ${location.state.boothNumber} submitted together. The booth is not held until approval.`
              : "Application submitted for organizer review.")}
        </Alert>
      )}
      {error && <ErrorState message={error} />}
      <div
        id="history"
        tabIndex={-1}
        className="participation-history scroll-mt-24 space-y-5 rounded-[28px] bg-surface p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight sm:text-2xl">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
              <FiList aria-hidden="true" />
            </span>
            Application history
          </h2>
          <div className="account-form w-full sm:w-60">
            <FormField
              id="history-status"
              label="Application status"
              labelIcon={FiFilter}
            >
              <Select
                value={status}
                options={[
                  { value: "", label: "All statuses" },
                  ...statuses.map((value) => ({
                    value,
                    label: value[0].toUpperCase() + value.slice(1),
                  })),
                ]}
                onChange={(event) => changeFilter("status", event.target.value)}
              />
            </FormField>
          </div>
        </div>
        {historyError ? (
          <ErrorState
            title="Application history unavailable"
            message={historyError}
            onRetry={refresh}
          />
        ) : (
          <>
            <DataTable
              caption="My Expo applications"
              rows={result?.applications || []}
              loading={historyLoading}
              emptyMessage="No applications found"
              columns={[
                {
                  key: "expo",
                  header: "Expo",
                  render: (row) => row.expoDetails?.title || "Expo unavailable",
                },
                {
                  key: "requestedBooth",
                  header: "Requested booth",
                  render: (row) =>
                    row.requestedBooth?.boothNumber || "Application only",
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
                {
                  key: "date",
                  header: "Submitted",
                  render: (row) => new Date(row.createdAt).toLocaleDateString(),
                },
                {
                  key: "action",
                  header: "Action",
                  render: (row) => (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full!"
                      onClick={(event) =>
                        showDetails(row.id, event.currentTarget)
                      }
                    >
                      Details
                    </Button>
                  ),
                },
              ]}
            />
            <Pagination
              page={page}
              totalPages={result?.pagination?.totalPages || 1}
              onPageChange={(value) => changeFilter("page", String(value))}
            />
          </>
        )}
      </div>
      {selected && (
        <div
          className="min-w-0 space-y-3 rounded-[28px] bg-surface p-5 sm:p-6"
          ref={detailsPanel}
          tabIndex={-1}
          role="region"
          aria-label="Application details"
        >
          <div className="flex flex-wrap justify-between gap-3">
            <h2 className="text-xl font-semibold">
              {selected.expoDetails?.title || "Application"}
            </h2>
            <Button variant="ghost" onClick={closeDetails}>
              Close details
            </Button>
          </div>
          <StatusBadge status={selected.status} />
          {selected.requestedBooth && (
            <p className="text-sm font-semibold">
              Requested booth {selected.requestedBooth.boothNumber} ·{" "}
              {selected.requestedBooth.floorName}
            </p>
          )}
          {["pending", "approved"].includes(selected.status) &&
            selected.expo && (
              <Link
                className="action-link mt-3"
                to={`/exhibitor/messages?start=exhibitor_organizer&expoId=${selected.expo}`}
              >
                Contact Expo organizer
              </Link>
            )}
          <p className="mt-3 text-sm text-ink-secondary">
            Purpose: {selected.purpose}
          </p>
          {selected.requirements && (
            <p className="mt-2 text-sm text-ink-secondary">
              Requirements: {selected.requirements}
            </p>
          )}
          {selected.rejectionReason && (
            <Alert tone="warning" title="Review feedback">
              {selected.rejectionReason}
            </Alert>
          )}
          {selected.status === "pending" && (
            <Button
              className="mt-4"
              variant="outline"
              onClick={() => setConfirmId(selected.id)}
            >
              Withdraw application
            </Button>
          )}
          {selected.status === "approved" && (
            <Link
              className="action-link mt-3"
              to={`/exhibitor/booths?expoId=${selected.expo}`}
            >
              {selected.requestedBooth ? "View my booth" : "Browse booths"}
            </Link>
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmId)}
        title="Withdraw application?"
        description="You can withdraw only a pending application. This action will be confirmed by the server."
        confirmLabel="Withdraw"
        destructive
        pending={pending}
        onCancel={() => setConfirmId("")}
        onConfirm={withdraw}
      />
    </>
  );
}
