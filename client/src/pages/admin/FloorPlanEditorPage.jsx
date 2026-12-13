import {
  FiArrowLeft,
  FiEdit3,
  FiUpload,
  FiPlus,
  FiX,
  FiGrid,
  FiUsers,
  FiFileText,
  FiCheckCircle,
} from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import Select from "../../components/common/Select.jsx";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  boothApi,
  floorApi,
  reservationApi,
} from "../../services/adminFloorService.js";
import { getApiError } from "../../services/api.js";
import AdminFloorMap from "../../components/admin/floor/AdminFloorMap.jsx";
import BoothForm from "../../components/admin/floor/BoothForm.jsx";
import FloorForm from "../../components/admin/floor/FloorForm.jsx";
import ReservationReasonDialog from "../../components/admin/floor/ReservationReasonDialog.jsx";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";

const imageTypes = ["image/jpeg", "image/png", "image/webp"];

import { useExpoLive, boothEvents } from "../../hooks/useExpoLive.js";

export default function FloorPlanEditorPage() {
  const { expoId, floorPlanId } = useParams();
  const { user } = useAuth();
  const [details, setDetails] = useState(null);
  const [reservations, setReservations] = useState(null);
  const [reservationPage, setReservationPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [showFloorForm, setShowFloorForm] = useState(false);
  const [showBoothForm, setShowBoothForm] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [reason, setReason] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [applications, setApplications] = useState(null);
  const [applicationsPage, setApplicationsPage] = useState(1);
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reservationError, setReservationError] = useState("");
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [applicationsRefresh, setApplicationsRefresh] = useState(0);
  const hasDetails = details?.floorPlan?.id === floorPlanId;

  useExpoLive(expoId, () => setRefresh((value) => value + 1), {
    events: boothEvents,
    floorId: floorPlanId,
  });
  useEffect(() => {
    let active = true;
    floorApi
      .detail(floorPlanId)
      .then((data) => {
        if (!active) return;
        if (data.floorPlan.expo !== expoId) {
          setError("This floor plan does not belong to the selected Expo.");
          return;
        }
        setDetails(data);
        setError("");
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [floorPlanId, expoId, refresh]);

  useEffect(() => {
    let active = true;
    reservationApi
      .list({ expoId, floorPlanId, page: reservationPage, limit: 10 })
      .then((data) => {
        if (active) {
          setReservations(data);
          setReservationError("");
        }
      })
      .catch((failure) => {
        if (active) setReservationError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, floorPlanId, reservationPage, refresh]);

  useEffect(() => {
    if (!selectedId || !hasDetails) return undefined;
    let active = true;
    reservationApi
      .approvedApplications(expoId, applicationsPage)
      .then((data) => {
        if (active) setApplications(data);
      })
      .catch((failure) => {
        if (active) setNotice(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [selectedId, hasDetails, expoId, applicationsPage, applicationsRefresh]);

  const floor =
    details?.floorPlan?.id === floorPlanId ? details.floorPlan : null;
  const booths = floor ? details.booths || [] : [];
  const selected = booths.find((booth) => booth.id === selectedId);
  const owner = Boolean(floor && floor.createdBy === user?.id);

  async function mutate(action, success) {
    if (pending) return false;
    setPending(true);
    setNotice("");
    try {
      await action();
      setNotice(success);
      setRefresh((value) => value + 1);
      return true;
    } catch (failure) {
      setNotice(getApiError(failure).message);
      return false;
    } finally {
      setPending(false);
    }
  }

  async function saveFloor(body) {
    const done = await mutate(
      () => floorApi.update(floorPlanId, body),
      "Floor plan saved.",
    );
    if (done) setShowFloorForm(false);
  }
  async function saveBooth(body) {
    const done = await mutate(
      () =>
        editing
          ? boothApi.update(editing.id, body)
          : boothApi.create({ floorPlanId, ...body }),
      editing ? "Booth saved." : "Booth created.",
    );
    if (done) {
      setShowBoothForm(false);
      setEditing(null);
    }
  }
  async function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!imageTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    await mutate(
      () => floorApi.image(floorPlanId, file),
      "Background image uploaded.",
    );
  }
  async function runConfirmed() {
    if (!confirm) return;
    const { action, id } = confirm;
    if (
      ["reject", "cancel"].includes(action) &&
      (reason.trim().length < 2 || reason.trim().length > 1000)
    ) {
      setNotice("Enter a reason of 2 to 1000 characters.");
      return;
    }
    const actions = {
      publish: () => floorApi.publish(id),
      unpublish: () => floorApi.unpublish(id),
      removeImage: () => floorApi.removeImage(id),
      deleteBooth: () => boothApi.remove(id),
      enable: () => boothApi.enable(id),
      disable: () => boothApi.disable(id),
      approve: () => reservationApi.approve(id),
      reject: () => reservationApi.reject(id, reason.trim()),
      cancel: () => reservationApi.cancel(id, reason.trim()),
    };
    const done = await mutate(
      actions[action],
      `${action[0].toUpperCase()}${action.slice(1)} completed.`,
    );
    if (done) {
      setConfirm(null);
      setReason("");
      if (action === "deleteBooth") setSelectedId(null);
    }
  }
  async function allocate() {
    if (!selected || !applicationId) return;
    const done = await mutate(
      () => reservationApi.allocate(selected.id, applicationId, notes.trim()),
      "Booth allocated to the approved applicant.",
    );
    if (done) {
      setApplicationId("");
      setNotes("");
      setApplicationsRefresh((value) => value + 1);
    }
  }
  const mapFloor = floor && {
    ...floor,
    backgroundImage: floorApi.imageUrl(floor.backgroundImage),
  };

  return (
    <section className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <PageMeta
        title="Manage floor plan"
        description="Booths, reservations and floor plan management"
      />
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
        to={`/admin/expos/${expoId}/floor-plans`}
      >
        <FiArrowLeft aria-hidden="true" />
        Back to floor plans
      </Link>
      {error && (
        <ErrorState
          title="Floor plan unavailable"
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      )}
      {!floor && !error && <Loader label="Loading floor plan" />}
      {floor && (
        <>
          <PageHeader
            title={floor.name}
            description={`${floor.hallName} · Floor ${floor.floorNumber} · ${floor.width} × ${floor.height} map units`}
            action={
              <StatusBadge status={floor.isPublished ? "published" : "draft"} />
            }
          />
          {notice && (
            <Alert dynamic title="Floor plan update">
              {notice}
            </Alert>
          )}
          {owner && (
            <div className="flex flex-wrap gap-2">
              <Button
                leadingIcon={<FiEdit3 aria-hidden="true" />}
                aria-expanded={showFloorForm}
                onClick={() => setShowFloorForm((value) => !value)}
              >
                {showFloorForm ? "Close plan form" : "Edit plan"}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setConfirm({
                    action: floor.isPublished ? "unpublish" : "publish",
                    id: floor.id,
                  })
                }
              >
                {floor.isPublished ? "Unpublish" : "Publish"}
              </Button>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-dashed border-control-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-hover focus-within:ring-2 focus-within:ring-accent">
                <FiUpload aria-hidden="true" />
                Upload map image
                <input
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={uploadImage}
                  disabled={pending}
                />
              </label>
              {floor.backgroundImage && (
                <Button
                  variant="outline"
                  onClick={() =>
                    setConfirm({ action: "removeImage", id: floor.id })
                  }
                >
                  Remove image
                </Button>
              )}
            </div>
          )}
          {showFloorForm && owner && (
            <FloorForm
              key={floor.id}
              initial={floor}
              onSave={saveFloor}
              pending={pending}
            />
          )}
          {!owner && (
            <Alert tone="info">
              This plan is viewable by administrators. Only the Expo owner can
              change it or its booths.
            </Alert>
          )}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_290px] xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 rounded-[28px] bg-surface p-3 sm:p-5">
              <AdminFloorMap
                floor={mapFloor}
                booths={booths}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </div>
            <aside className="space-y-4 rounded-[28px] bg-surface p-5 wrap-anywhere">
              <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                  <FiGrid aria-hidden="true" />
                </span>
                {selected ? `Booth ${selected.boothNumber}` : "Booth details"}
              </h2>
              {selected ? (
                <>
                  <StatusBadge status={selected.status} />
                  <p className="text-sm text-ink-secondary">
                    {selected.type} · {selected.size.width} ×{" "}
                    {selected.size.length} m
                  </p>
                  <p className="text-sm">
                    {selected.name || "Exhibition space"}
                  </p>
                  <p className="text-sm text-ink-secondary">
                    {selected.description}
                  </p>
                  <p className="text-sm">{selected.facilities?.join(", ")}</p>
                  {owner && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(selected);
                          setShowBoothForm(true);
                        }}
                      >
                        Edit
                      </Button>
                      {["available", "unavailable"].includes(
                        selected.status,
                      ) && (
                        <Button
                          variant="outline"
                          onClick={() =>
                            setConfirm({
                              action:
                                selected.status === "unavailable"
                                  ? "enable"
                                  : "disable",
                              id: selected.id,
                            })
                          }
                        >
                          {selected.status === "unavailable"
                            ? "Enable"
                            : "Disable"}
                        </Button>
                      )}
                      <Button
                        variant="destructive"
                        onClick={() =>
                          setConfirm({ action: "deleteBooth", id: selected.id })
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-ink-secondary">
                  Select a booth on the map or use the list below it to see its
                  details.
                </p>
              )}
            </aside>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold">Booths</h2>
              <p className="text-sm text-ink-secondary">
                {booths.length} spaces on this plan
              </p>
            </div>
            {owner && (
              <Button
                aria-expanded={showBoothForm}
                leadingIcon={
                  showBoothForm ? (
                    <FiX aria-hidden="true" />
                  ) : (
                    <FiPlus aria-hidden="true" />
                  )
                }
                onClick={() => {
                  setEditing(null);
                  setShowBoothForm((value) => !value);
                }}
              >
                {showBoothForm ? "Close form" : "Add booth"}
              </Button>
            )}
          </div>
          {showBoothForm && owner && (
            <BoothForm
              key={editing?.id || "new"}
              booth={editing}
              floor={floor}
              onSave={saveBooth}
              pending={pending}
            />
          )}
          {!booths.length && (
            <EmptyState
              title="No booths yet"
              description="Add booth geometry to this floor plan."
            />
          )}
          {selected && owner && selected.status === "available" && (
            <div className="account-form space-y-4 rounded-[28px] bg-surface p-5 sm:p-6">
              <h3 className="text-xl font-semibold">
                Manual allocation · {selected.boothNumber}
              </h3>
              <p className="text-sm text-ink-secondary">
                Select the approved exhibitor who will use this booth.
              </p>
              <FormField
                id="allocation-application"
                label="Approved application"
                labelIcon={FiFileText}
                required
              >
                <Select
                  value={applicationId}
                  onChange={(event) => setApplicationId(event.target.value)}
                >
                  <option value="">Select approved application</option>
                  {applications?.applications.map((application) => (
                    <option key={application.id} value={application.id}>
                      {application.exhibitorDetails?.companyName ||
                        application.id}
                    </option>
                  ))}
                </Select>
              </FormField>
              <Pagination
                page={applicationsPage}
                totalPages={applications?.pagination?.totalPages || 0}
                onPageChange={setApplicationsPage}
              />
              <FormField
                id="allocation-notes"
                label="Allocation notes"
                labelIcon={FiEdit3}
              >
                <Textarea
                  rows={2}
                  placeholder="Optional notes for this allocation"
                  maxLength={1000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </FormField>
              <Button
                leadingIcon={<FiCheckCircle aria-hidden="true" />}
                disabled={!applicationId}
                loading={pending}
                onClick={allocate}
              >
                Allocate booth
              </Button>
            </div>
          )}
          <div>
            <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
              <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
                <FiUsers size={20} aria-hidden="true" />
              </span>
              Reservations
            </h2>
            <p className="text-sm text-ink-secondary">
              Requests and manual allocations for this floor plan
            </p>
          </div>
          {reservationError && (
            <ErrorState
              title="Reservations unavailable"
              message={reservationError}
              onRetry={() => setRefresh((value) => value + 1)}
            />
          )}
          {!reservations && !reservationError && (
            <Loader label="Loading reservations" />
          )}
          {reservations && !reservations.reservations.length && (
            <EmptyState
              title="No reservations"
              description="Requests will appear here when exhibitors select booths."
            />
          )}
          {reservations?.reservations.length > 0 && (
            <div className="participation-history overflow-x-auto rounded-[28px] bg-surface">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-line bg-surface-soft text-ink-secondary">
                  <tr>
                    <th className="p-4">Booth</th>
                    <th className="p-4">Exhibitor</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.reservations.map((reservation) => (
                    <tr
                      key={reservation.id}
                      className="border-b border-line last:border-0"
                    >
                      <td data-label="Booth" className="p-4">
                        {reservation.boothDetails?.boothNumber ||
                          reservation.booth}
                      </td>
                      <td data-label="Exhibitor" className="p-4">
                        {reservation.exhibitorDetails?.companyName ||
                          reservation.exhibitor}
                      </td>
                      <td data-label="Type" className="p-4 capitalize">
                        {reservation.allocationType}
                      </td>
                      <td data-label="Status" className="p-4">
                        <StatusBadge status={reservation.status} />
                      </td>
                      <td data-label="Action" className="p-4">
                        <div className="flex flex-wrap gap-2">
                          {owner && reservation.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  setConfirm({
                                    action: "approve",
                                    id: reservation.id,
                                  })
                                }
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setConfirm({
                                    action: "reject",
                                    id: reservation.id,
                                  })
                                }
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          {owner && reservation.status === "approved" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setConfirm({
                                  action: "cancel",
                                  id: reservation.id,
                                })
                              }
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={reservationPage}
            totalPages={reservations?.pagination?.totalPages || 0}
            onPageChange={setReservationPage}
          />
        </>
      )}
      <ConfirmDialog
        open={
          Boolean(confirm) && !["reject", "cancel"].includes(confirm?.action)
        }
        title={`${confirm?.action || "Confirm"} action?`}
        description="The server will check ownership, Expo state and linked records before applying this change."
        destructive={confirm?.action === "deleteBooth"}
        pending={pending}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirmed}
      />
      <ReservationReasonDialog
        action={
          ["reject", "cancel"].includes(confirm?.action) ? confirm.action : null
        }
        reason={reason}
        onReason={setReason}
        pending={pending}
        onClose={() => {
          setConfirm(null);
          setReason("");
        }}
        onConfirm={runConfirmed}
      />
    </section>
  );
}
