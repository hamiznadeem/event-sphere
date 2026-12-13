import FormField from "../../components/common/FormField.jsx";
import { FiArrowLeft, FiEdit3, FiSend, FiMapPin } from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AdminFloorMap from "../../components/admin/floor/AdminFloorMap.jsx";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Textarea from "../../components/common/Textarea.jsx";
import { getApiError } from "../../services/api.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { participationApi } from "../../services/exhibitorParticipationService.js";

import { useExpoLive, boothEvents } from "../../hooks/useExpoLive.js";

export default function BoothRequestPage() {
  const { expoId, boothId } = useParams();
  const navigate = useNavigate();
  const [expo, setExpo] = useState(null);
  const [booth, setBooth] = useState(null);
  const [layout, setLayout] = useState(null);
  const [approved, setApproved] = useState(false);
  const [activeReservation, setActiveReservation] = useState(null);
  const [eligible, setEligible] = useState(false);
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(0);

  useExpoLive(expoId, () => setRefresh((value) => value + 1), {
    events: boothEvents,
  });
  useEffect(() => {
    let active = true;
    Promise.all([
      participationApi.getExpo(expoId),
      participationApi.getBooth(expoId, boothId),
      participationApi.listApplications({
        expoId,
        status: "approved",
        page: 1,
        limit: 10,
      }),
      Promise.all(
        ["pending", "approved"].map((status) =>
          participationApi.listReservations({
            expoId,
            status,
            page: 1,
            limit: 1,
          }),
        ),
      ),
    ])
      .then(async ([expoRecord, boothRecord, applications, reservations]) => {
        const [floor, eligibility] = await Promise.all([
          participationApi.getFloorPlan(expoId, boothRecord.floorPlan),
          participationApi
            .listEligibleBooths(expoId, {
              floorPlanId: boothRecord.floorPlan,
              search: boothRecord.boothNumber,
              page: 1,
              limit: 100,
            })
            .catch(() => ({ booths: [] })),
        ]);
        if (!active) return;
        setExpo(expoRecord);
        setBooth(boothRecord);
        setLayout(floor);
        setApproved((applications.applications || []).length > 0);
        setActiveReservation(
          reservations.flatMap((item) => item.reservations || [])[0] || null,
        );
        setEligible(
          (eligibility.booths || []).some((item) => item.id === boothId),
        );
        setNow(Date.now());
        setError("");
      })
      .catch((failure) => active && setError(getApiError(failure).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [expoId, boothId, refresh]);

  const canRequest = Boolean(
    approved &&
    !activeReservation &&
    eligible &&
    booth?.status === "available" &&
    expo &&
    new Date(expo.startDate).getTime() > now,
  );

  async function reserve() {
    if (pending || !canRequest) return;
    setPending(true);
    setError("");
    try {
      await participationApi.reserveBooth({
        boothId,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      navigate("/exhibitor/booths", { state: { reserved: true } });
    } catch (failure) {
      setConfirm(false);
      setError(getApiError(failure).message);
      // Concurrent requests may have changed booth availability or the active allocation.
      setRefresh((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5 wrap-anywhere">
      <PageMeta
        title="Request booth"
        description="Review booth availability and submit a reservation request"
      />
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
        to="/exhibitor/booths"
      >
        <FiArrowLeft aria-hidden="true" />
        Back to booths
      </Link>
      <PageHeader
        title={booth ? `Booth ${booth.boothNumber}` : "Booth request"}
        description="The organizer reviews booth requests after submission."
      />
      {error && (
        <ErrorState
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      )}
      {loading ? (
        <p role="status">Checking booth availability…</p>
      ) : (
        booth && (
          <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            {layout && (
              <div className="min-w-0">
                <AdminFloorMap
                  floor={{
                    ...layout.floorPlan,
                    backgroundImage: expoImageUrl(
                      layout.floorPlan.backgroundImage,
                    ),
                  }}
                  booths={layout.booths}
                  selectedId={boothId}
                  onSelect={(id) =>
                    navigate(`/exhibitor/booths/${expoId}/${id}`)
                  }
                />
              </div>
            )}
            <div className="min-w-0 account-form space-y-4 rounded-[28px] bg-surface p-5 sm:p-6">
              <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
                  <FiMapPin aria-hidden="true" />
                </span>
                {expo?.title || "Expo"}
              </h2>
              <p className="text-sm text-ink-secondary">
                {layout?.floorPlan?.hallName} · {layout?.floorPlan?.name}
              </p>
              <p className="text-sm">
                {booth.name || booth.boothNumber} · {booth.type}
              </p>
              <p className="text-sm text-ink-secondary">
                {booth.size?.width} × {booth.size?.length} metres
              </p>
              {booth.description && (
                <p className="text-sm text-ink-secondary">
                  {booth.description}
                </p>
              )}
              {booth.facilities?.length > 0 && (
                <p className="text-sm text-ink-secondary">
                  Facilities: {booth.facilities.join(", ")}
                </p>
              )}
              <p className="text-sm">
                Current booth status: <strong>{booth.status}</strong>
              </p>
              {!approved && (
                <Alert tone="warning">
                  An approved Expo application is required.{" "}
                  <Link
                    className="inline-link"
                    to="/exhibitor/applications?view=mine"
                  >
                    View applications
                  </Link>
                  .
                </Alert>
              )}
              {activeReservation && (
                <Alert tone="info">
                  You already have a {activeReservation.status} booth
                  reservation for this Expo.
                </Alert>
              )}
              {approved && !activeReservation && !eligible && (
                <Alert tone="warning">
                  This booth is currently unavailable for a new request. Refresh
                  to check again.
                </Alert>
              )}
              {canRequest && (
                <>
                  <FormField
                    id="booth-notes"
                    label="Notes for the organizer (optional)"
                    labelIcon={FiEdit3}
                  >
                    <Textarea
                      maxLength={1000}
                      placeholder="Add any setup details for the organizer"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                    />
                  </FormField>
                  <Button
                    className="w-full rounded-full!"
                    leadingIcon={<FiSend aria-hidden="true" />}
                    disabled={notes.trim().length > 1000}
                    onClick={() => setConfirm(true)}
                  >
                    Request booth
                  </Button>
                </>
              )}
            </div>
          </div>
        )
      )}
      <ConfirmDialog
        open={confirm}
        title="Submit booth request?"
        description={`Request booth ${booth?.boothNumber || ""} for organizer review. Availability is checked again by the server.`}
        confirmLabel="Submit request"
        pending={pending}
        onCancel={() => setConfirm(false)}
        onConfirm={reserve}
      />
    </section>
  );
}
