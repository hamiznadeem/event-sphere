import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowUpRight, FiCheck, FiRefreshCw } from "react-icons/fi";
import { participationApi } from "../../services/exhibitorParticipationService.js";
import { useRealtime } from "../../context/RealtimeContext.jsx";
import Button from "../common/Button.jsx";
import Loader from "../common/Loader.jsx";
import Pagination from "../common/Pagination.jsx";
import Select from "../common/Select.jsx";
import StatusBadge from "../common/StatusBadge.jsx";

const applicationsPath = "/exhibitor/applications";
const profilePath = "/exhibitor/profile";
const linkStyle =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-app px-4 text-sm font-semibold hover:bg-hover";

function Step({ number, title, status, label, detail, action, to }) {
  const done = status === "completed" || status === "approved";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <span
        aria-hidden="true"
        className={`grid size-9 place-items-center rounded-full text-sm font-semibold ${done ? "bg-[var(--tile-mint)] text-[var(--tile-text)]" : "bg-app"}`}
      >
        {done ? <FiCheck /> : number}
      </span>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{title}</h3>
          <StatusBadge status={status} label={label} />
        </div>
        {detail && <p className="mt-1 text-sm text-ink-secondary">{detail}</p>}
      </div>
      {to ? (
        <Link
          to={to}
          className={`${linkStyle} col-start-2 justify-self-start sm:col-start-3`}
        >
          {action} <FiArrowUpRight aria-hidden="true" />
        </Link>
      ) : (
        <Button
          size="sm"
          disabled
          variant="ghost"
          className="col-start-2 justify-self-start sm:col-start-3"
        >
          {action}
        </Button>
      )}
    </li>
  );
}

function BoothStep({ application }) {
  const [result, setResult] = useState(null);
  const expoId = application.expo;
  const to = `/exhibitor/booths?expoId=${expoId}`;
  useEffect(() => {
    let active = true;
    // A previously approved booth can be cancelled. Read the latest reservation.
    participationApi.listReservations({ expoId, page: 1, limit: 1 }).then(
      ({ reservations }) => {
        if (active)
          setResult({ reservation: reservations[0], now: Date.now() });
      },
      () => {
        if (active) setResult({ error: true });
      },
    );
    return () => {
      active = false;
    };
  }, [expoId]);

  if (!result)
    return (
      <li className="py-4">
        <Loader label="Checking booth status" />
      </li>
    );
  const { reservation, now, error } = result;
  const expo = application.expoDetails;
  const active = ["pending", "approved"].includes(reservation?.status);
  const open =
    expo?.status === "published" && new Date(expo.startDate).getTime() > now;
  const canChoose = !error && !active && open;
  const number = reservation?.boothDetails?.boothNumber;
  const floor = reservation?.floorPlanDetails?.name;
  let statusLabel = reservation?.status || (open ? "Choose a booth" : "Closed");
  if (reservation?.status === "approved") statusLabel = "Allocated";
  if (error) statusLabel = "Unavailable";
  return (
    <Step
      number={5}
      title="Booth allocation"
      status={reservation?.status || "inactive"}
      label={statusLabel}
      detail={
        error
          ? "Could not check reservations. Refresh to try again."
          : number && [`Booth ${number}`, floor].filter(Boolean).join(" · ")
      }
      action={canChoose ? "Select booth" : "View reservations"}
      to={canChoose ? to : to + "#history"}
    />
  );
}

export default function ParticipationProgress({ dashboard, company }) {
  const { hasProfile, profileComplete } = dashboard;
  const hasDocuments = Boolean(company?.documents?.length);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState("");
  const [history, setHistory] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const { notificationRevision } = useRealtime();
  useEffect(() => {
    if (!hasProfile) return;
    let active = true;
    participationApi.listApplications({ page, limit: 50 }).then(
      (result) => {
        if (active) setHistory(result);
      },
      () => {
        if (active) setHistory({ error: true });
      },
    );
    return () => {
      active = false;
    };
  }, [hasProfile, page, refresh, notificationRevision]);

  const applications = history?.applications || [];
  const current =
    applications.find((item) => item.expo === selected) || applications[0];
  const applicationPath = current
    ? `${applicationsPath}/${current.expo}`
    : applicationsPath;
  const requested = current?.requestedBooth;
  const pending = current?.status === "pending";
  const canApply = profileComplete && hasDocuments;
  return (
    <section
      aria-labelledby="participation-progress"
      className="account-form space-y-3 rounded-[28px] bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="participation-progress"
          className="text-xl font-semibold tracking-tight"
        >
          Participation progress
        </h2>
        {hasProfile && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              leadingIcon={<FiRefreshCw />}
              onClick={() => {
                setHistory(null);
                setRefresh((value) => value + 1);
              }}
            >
              Refresh
            </Button>
            <Link className={linkStyle} to={applicationsPath + "?view=mine"}>
              My applications
            </Link>
            {current && (
              <Link className={linkStyle} to={applicationsPath}>
                Find another Expo
              </Link>
            )}
          </div>
        )}
      </div>
      {!hasProfile && <p>Start with your company profile</p>}
      {current && (
        <label className="grid min-w-0 max-w-md gap-1 text-sm font-medium">
          Track an Expo
          <Select
            value={current.expo}
            onChange={(event) => setSelected(event.target.value)}
            options={applications.map((item) => ({
              value: item.expo,
              label: item.expoDetails?.title || "Past Expo",
            }))}
          />
        </label>
      )}
      <ol className="divide-y divide-line">
        <Step
          number={1}
          title="Company profile"
          status={profileComplete ? "completed" : "pending"}
          label={profileComplete ? "Complete" : "Required"}
          action={hasProfile ? "Edit profile" : "Create company profile"}
          to={profilePath}
        />
        <Step
          number={2}
          title="Supporting documents"
          status={hasDocuments ? "completed" : "inactive"}
          label={hasDocuments ? "Uploaded" : "Required"}
          action={hasDocuments ? "View documents" : "Upload documents"}
          to={hasProfile && profilePath + "?tab=documents"}
        />
        {hasProfile && !history ? (
          <li className="py-4">
            <Loader label="Loading applications" />
          </li>
        ) : history?.error ? (
          <li className="py-4 text-sm">
            Could not load applications. Refresh to try again or{" "}
            <Link className="inline-link" to={applicationsPath}>
              open applications
            </Link>
            .
          </li>
        ) : (
          <>
            <Step
              number={3}
              title="Expo application"
              status={current ? "completed" : "inactive"}
              label={current ? "Submitted" : canApply ? "Ready" : "Not started"}
              detail={
                requested
                  ? `Requested booth ${requested.boothNumber} · ${requested.floorName}`
                  : !current &&
                    "Choose an Expo and select a booth in the application."
              }
              action={current ? "View submission" : "Find an Expo"}
              to={applicationPath}
            />
            <Step
              number={4}
              title="Organizer review"
              status={current?.status || "inactive"}
              label={current?.status || "Awaiting submission"}
              detail={
                pending &&
                requested &&
                "The organizer reviews your application and booth together."
              }
              action={pending ? "Contact organizer" : "View outcome"}
              to={
                pending
                  ? `/exhibitor/messages?start=exhibitor_organizer&expoId=${current.expo}`
                  : current && applicationPath
              }
            />
            {current?.status === "approved" ? (
              <BoothStep
                key={`${current.expo}-${notificationRevision}`}
                application={current}
              />
            ) : (
              <Step
                number={5}
                title="Booth allocation"
                status={pending && requested ? "pending" : "inactive"}
                label={pending && requested ? "Under review" : "Not allocated"}
                detail={
                  pending && requested
                    ? "The booth is not held while you wait."
                    : undefined
                }
                action={pending ? "View application" : "View booths"}
                to={pending ? applicationPath : "/exhibitor/booths"}
              />
            )}
          </>
        )}
      </ol>
      <Pagination
        page={page}
        totalPages={history?.pagination?.totalPages || 0}
        onPageChange={(value) => {
          setSelected("");
          setHistory(null);
          setPage(value);
        }}
      />
    </section>
  );
}
