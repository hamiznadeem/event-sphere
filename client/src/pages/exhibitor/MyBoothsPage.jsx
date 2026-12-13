import {
  FiGrid,
  FiCalendar,
  FiMap,
  FiEdit3,
  FiFilter,
  FiList,
  FiArrowDown,
} from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import AdminFloorMap from "../../components/admin/floor/AdminFloorMap.jsx";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import Select from "../../components/common/Select.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import { getApiError } from "../../services/api.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { participationApi } from "../../services/exhibitorParticipationService.js";

const reservationStatuses = ["pending", "approved", "rejected", "cancelled"];

import { useExpoLive, boothEvents } from "../../hooks/useExpoLive.js";

export default function MyBoothsPage() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const status = params.get("status") || "";
  const expoId = params.get("expoId") || "";
  const [applications, setApplications] = useState([]);
  const [result, setResult] = useState(null);
  const [floors, setFloors] = useState([]);
  const [floorId, setFloorId] = useState("");
  const [layout, setLayout] = useState(null);
  const [selectedBooth, setSelectedBooth] = useState("");
  const [selected, setSelected] = useState(null);
  const [activeReservations, setActiveReservations] = useState([]);
  const [activeExpoId, setActiveExpoId] = useState("");
  const [reason, setReason] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(0);

  useExpoLive(expoId, () => setRefresh((value) => value + 1), {
    events: boothEvents,
  });
  useEffect(() => {
    let active = true;
    Promise.all([
      participationApi
        .listApplications({ status: "approved", page: 1, limit: 100 })
        .catch((failure) => {
          if (failure.response?.status === 404) return { applications: [] };
          throw failure;
        }),
      participationApi
        .listReservations({
          page,
          limit: 10,
          ...(status ? { status } : {}),
          ...(expoId ? { expoId } : {}),
        })
        .catch((failure) => {
          if (failure.response?.status === 404)
            return { reservations: [], pagination: { totalPages: 0 } };
          throw failure;
        }),
    ])
      .then(([own, reservations]) => {
        if (!active) return;
        setApplications(own.applications || []);
        setResult(reservations);
        setNow(Date.now());
        setError("");
      })
      .catch((failure) => active && setError(getApiError(failure).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [expoId, status, page, refresh]);

  useEffect(() => {
    if (!expoId) return;
    let active = true;
    Promise.all(
      ["pending", "approved"].map((value) =>
        participationApi.listReservations({
          expoId,
          status: value,
          page: 1,
          limit: 1,
        }),
      ),
    )
      .then((items) => {
        if (!active) return;
        setActiveReservations(items.flatMap((item) => item.reservations || []));
        setActiveExpoId(expoId);
      })
      .catch((failure) => active && setError(getApiError(failure).message));
    return () => {
      active = false;
    };
  }, [expoId, refresh]);

  useEffect(() => {
    if (!expoId) return;
    let active = true;
    participationApi
      .listFloorPlans(expoId)
      .then((items) => {
        if (!active) return;
        setFloors(items);
        setFloorId((current) =>
          items.some((item) => item.id === current)
            ? current
            : items[0]?.id || "",
        );
      })
      .catch((failure) => active && setError(getApiError(failure).message));
    return () => {
      active = false;
    };
  }, [expoId, refresh]);

  useEffect(() => {
    if (!expoId || !floorId) return;
    let active = true;
    participationApi
      .getFloorPlan(expoId, floorId)
      .then((value) => {
        if (active) {
          setLayout(value);
          setSelectedBooth("");
        }
      })
      .catch((failure) => active && setError(getApiError(failure).message));
    return () => {
      active = false;
    };
  }, [expoId, floorId, refresh]);

  function change(name, value) {
    if (name === "expoId") {
      setFloorId("");
      setLayout(null);
      setSelectedBooth("");
    }
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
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
    try {
      setSelected(await participationApi.getReservation(id));
      setReason("");
    } catch (failure) {
      setError(getApiError(failure).message);
    }
  }

  async function cancel() {
    if (pending || !selected || selected.status !== "pending") return;
    if (reason.trim().length < 2 || reason.trim().length > 1000) {
      setError("Cancellation reason must contain 2 to 1000 characters.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await participationApi.cancelReservation(selected.id, reason.trim());
      setSelected(null);
      setConfirmCancel(false);
      setReason("");
      setNotice("Reservation cancelled.");
      setRefresh((value) => value + 1);
    } catch (failure) {
      setConfirmCancel(false);
      setError(getApiError(failure).message);
      setRefresh((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  const approved = applications.filter(
    (item) =>
      item.expoDetails?.endDate &&
      new Date(item.expoDetails.endDate).getTime() > now,
  );
  const activeCheckDone = activeExpoId === expoId;
  const current = activeCheckDone
    ? activeReservations.find((item) => item.expo === expoId)
    : null;
  const booth = layout?.booths?.find((item) => item.id === selectedBooth);
  return (
    <section className="space-y-5 wrap-anywhere">
      <PageMeta
        title="My booths"
        description="Expo floor plans and company booth reservations"
      />
      <PageHeader
        title="Booths & reservations"
        description="Browse published floor plans and follow your reservation requests."
        action={
          <a
            href="#history"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
          >
            <FiArrowDown aria-hidden="true" />
            View my reservations
          </a>
        }
      />
      {(notice || location.state?.reserved) && (
        <Alert tone="success" dynamic>
          {notice || "Booth request submitted for organizer review."}
        </Alert>
      )}
      {error && (
        <ErrorState
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      )}
      <div className="rounded-[28px] bg-surface p-5 sm:p-6">
        <h2 className="flex items-center gap-3 text-xl font-semibold">
          <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
            <FiGrid aria-hidden="true" />
          </span>
          Explore floor plans
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          An approved Expo application is required before requesting a booth.
        </p>
        <div className="account-form mt-5 grid gap-4 sm:grid-cols-2 [&>div]:min-w-0">
          <FormField id="booth-expo" label="Expo" labelIcon={FiCalendar}>
            <Select
              value={expoId}
              options={[
                { value: "", label: "Choose an approved Expo" },
                ...approved.map((item) => ({
                  value: item.expo,
                  label: item.expoDetails?.title || "Expo",
                })),
              ]}
              onChange={(event) => change("expoId", event.target.value)}
            />
          </FormField>
          {expoId && (
            <FormField id="booth-hall" label="Hall" labelIcon={FiMap}>
              <Select
                value={floorId}
                options={floors.map((item) => ({
                  value: item.id,
                  label: `${item.hallName} · ${item.name}`,
                }))}
                onChange={(event) => setFloorId(event.target.value)}
              />
            </FormField>
          )}
        </div>
        {!approved.length && !loading && (
          <p className="mt-3 text-sm text-ink-secondary">
            No approved applications yet.{" "}
            <Link className="inline-link" to="/exhibitor/applications">
              Find an Expo
            </Link>
            .
          </p>
        )}
        {expoId && !floors.length && !loading && (
          <p className="mt-3 text-sm text-ink-secondary">
            No published floor plans are available for this Expo.
          </p>
        )}
        {current && (
          <Alert tone="info" title="Active request">
            You already have a {current.status} reservation for this Expo. Only
            one active reservation is allowed.
          </Alert>
        )}
        {layout && layout.floorPlan?.id === floorId && (
          <div className="mt-5 min-w-0 space-y-4">
            <AdminFloorMap
              floor={{
                ...layout.floorPlan,
                backgroundImage: expoImageUrl(layout.floorPlan.backgroundImage),
              }}
              booths={layout.booths}
              selectedId={selectedBooth}
              onSelect={setSelectedBooth}
            />
            {booth && (
              <div className="rounded-2xl bg-surface-soft p-4">
                <h3 className="font-semibold">Booth {booth.boothNumber}</h3>
                <p className="text-sm text-ink-secondary">
                  {booth.type} · {booth.size?.width} × {booth.size?.length}{" "}
                  metres · {booth.status}
                </p>
                {booth.facilities?.length > 0 && (
                  <p className="text-sm text-ink-secondary">
                    Facilities: {booth.facilities.join(", ")}
                  </p>
                )}
                {booth.status === "available" &&
                  activeCheckDone &&
                  !current && (
                    <Link
                      className="mt-3 inline-flex min-h-11 items-center rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
                      to={`/exhibitor/booths/${expoId}/${booth.id}`}
                    >
                      Request this booth
                    </Link>
                  )}
              </div>
            )}
          </div>
        )}
      </div>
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
            My reservations
          </h2>
          <div className="account-form w-full sm:w-60">
            <FormField
              id="history-status"
              label="Reservation status"
              labelIcon={FiFilter}
            >
              <Select
                value={status}
                options={[
                  { value: "", label: "All statuses" },
                  ...reservationStatuses.map((value) => ({
                    value,
                    label: value[0].toUpperCase() + value.slice(1),
                  })),
                ]}
                onChange={(event) => change("status", event.target.value)}
              />
            </FormField>
          </div>
        </div>
        {!error && (
          <>
            <DataTable
              caption="My booth reservations"
              rows={result?.reservations || []}
              loading={loading}
              emptyMessage="No reservations found"
              columns={[
                {
                  key: "expo",
                  header: "Expo",
                  render: (row) => row.expoDetails?.title || "Expo unavailable",
                },
                {
                  key: "booth",
                  header: "Booth",
                  render: (row) =>
                    row.boothDetails?.boothNumber || "Booth unavailable",
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
                {
                  key: "details",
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
              onPageChange={(value) => change("page", String(value))}
            />
          </>
        )}
      </div>
      {selected && (
        <div
          className="rounded-[28px] bg-surface p-5 sm:p-6"
          ref={detailsPanel}
          tabIndex={-1}
          role="region"
          aria-label="Reservation details"
        >
          <div className="flex flex-wrap justify-between gap-3">
            <h2 className="text-xl font-semibold">
              {selected.expoDetails?.title} ·{" "}
              {selected.boothDetails?.boothNumber}
            </h2>
            <Button variant="ghost" onClick={closeDetails}>
              Close details
            </Button>
          </div>
          <StatusBadge status={selected.status} />
          {selected.status === "approved" && selected.expo && (
            <Link
              className="action-link mt-3"
              to={`/exhibitor/messages?start=exhibitor_exhibitor&expoId=${selected.expo}`}
            >
              Message a neighboring exhibitor
            </Link>
          )}
          <p className="mt-3 text-sm">
            Hall: {selected.floorPlanDetails?.hallName || "Unavailable"}
          </p>
          <p className="text-sm">Allocation: {selected.allocationType}</p>
          {selected.notes && (
            <p className="mt-2 text-sm">Notes: {selected.notes}</p>
          )}
          {selected.rejectionReason && (
            <Alert tone="warning" title="Review feedback">
              {selected.rejectionReason}
            </Alert>
          )}
          {selected.cancellationReason && (
            <p className="mt-2 text-sm">
              Cancellation reason: {selected.cancellationReason}
            </p>
          )}
          {selected.status === "pending" && (
            <div className="account-form mt-5 space-y-4">
              <FormField
                id="reservation-cancel-reason"
                label="Cancellation reason"
                required
                labelIcon={FiEdit3}
                hint="Enter at least 2 characters."
              >
                <Textarea
                  placeholder="Why are you cancelling this request?"
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </FormField>
              <Button
                className="rounded-full!"
                variant="destructive"
                loading={pending}
                disabled={reason.trim().length < 2}
                onClick={() => setConfirmCancel(true)}
              >
                Cancel pending request
              </Button>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirmCancel}
        title="Cancel booth request?"
        description="Only a pending request can be cancelled. Your reason will be saved after the server confirms the cancellation."
        confirmLabel="Confirm cancellation"
        destructive
        pending={pending}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancel}
      />
    </section>
  );
}
