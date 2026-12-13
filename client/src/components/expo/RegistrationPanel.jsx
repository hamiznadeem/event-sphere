import { expoRegistrationState } from "../../hooks/useExpoTiming.js";
import StatusBadge from "../common/StatusBadge.jsx";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import {
  getExpoRegistrationAvailability,
  getSessionRegistrationAvailability,
} from "../../services/attendeeRegistrationService.js";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import ExpoRegistrationAction from "../attendee/registration/ExpoRegistrationAction.jsx";
import SessionRegistrationAction from "../attendee/registration/SessionRegistrationAction.jsx";
import BookmarkButton from "../attendee/bookmark/BookmarkButton.jsx";
import Loader from "../common/Loader.jsx";
import { CatalogState } from "./PublicStates.jsx";

export default function RegistrationPanel({
  expoId,
  expoTitle,
  timing,
  sessionId,
  timezone,
  registrationRequired,
  registrationDeadline,
  revision = 0,
}) {
  const auth = useAuth();
  const { pathname, search } = useLocation();
  const user = auth?.user;
  const attendee = user?.role === "attendee";
  const session = Boolean(sessionId);
  const ended = !session && timing === "ended";
  const key =
    attendee || auth?.isInitializing || ended
      ? null
      : `${expoId}:${sessionId || "expo"}:${revision}`;
  const availability = usePublicResource(key, () =>
    session
      ? getSessionRegistrationAvailability(expoId, sessionId)
      : getExpoRegistrationAvailability(expoId),
  );
  const openAccess =
    session &&
    (availability.data?.registrationRequired ?? registrationRequired) === false;
  const deadline =
    availability.data?.registrationDeadline ?? registrationDeadline;
  const remaining = session
    ? availability.data?.remainingSeats
    : availability.data?.remainingSlots;
  if (ended)
    return (
      <aside className="space-y-3 rounded-[28px] bg-surface p-6">
        <h2 className="text-xl font-semibold">This Expo has ended</h2>
        <Link className="action-link" to="/expos">
          Explore other Expos
        </Link>
      </aside>
    );
  const state = expoRegistrationState(timing, availability.data);
  const canRegister = session
    ? availability.data?.registrationOpen
    : state === "open";
  const publicReturnTo = pathname + search;

  return (
    <aside className="space-y-4 rounded-[28px] bg-surface p-6">
      <h2 className="text-2xl font-semibold tracking-tight">
        {openAccess ? "Open-access session" : "Plan your visit"}
      </h2>
      {openAccess && (
        <p className="text-ink-secondary">
          No separate session registration is required. Expo participation rules
          still apply.
        </p>
      )}
      {deadline && (
        <p className="text-sm text-ink-secondary">
          Deadline: {formatDate(deadline, timezone)} at{" "}
          {formatTime(deadline, timezone)} ({timezone})
        </p>
      )}
      {auth?.isInitializing ? (
        <Loader label="Checking your account" />
      ) : attendee ? (
        <>
          {session ? (
            !openAccess && (
              <SessionRegistrationAction
                expoId={expoId}
                sessionId={sessionId}
                revision={revision}
              />
            )
          ) : (
            <ExpoRegistrationAction
              timing={timing}
              expoId={expoId}
              expoTitle={expoTitle}
              revision={revision}
            />
          )}
          <BookmarkButton
            bookmarkType={session ? "session" : "expo"}
            expoId={expoId}
            sessionId={sessionId}
          />
        </>
      ) : (
        <CatalogState
          isLoading={availability.isLoading}
          error={availability.error}
          onRetry={availability.reload}
        >
          {availability.data && (
            <div className="space-y-4">
              {!session && state === "full" && (
                <StatusBadge status="full" label="Fully booked" />
              )}
              {!openAccess && (
                <p className="text-ink-secondary">
                  {canRegister
                    ? "Registration is open."
                    : "Registration is closed."}
                </p>
              )}
              {typeof remaining === "number" && (session || canRegister) && (
                <p className="text-sm">
                  {session ? "Seats remaining" : "Places remaining"}:{" "}
                  {remaining}
                </p>
              )}
              {!user ? (
                <Link
                  to="/login"
                  state={{ publicReturnTo }}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-action px-5 py-3 text-sm font-semibold text-action-text hover:opacity-90"
                >
                  {canRegister
                    ? "Sign in to continue"
                    : `Sign in to save this ${session ? "session" : "Expo"}`}
                </Link>
              ) : (
                !openAccess &&
                (session || canRegister) && (
                  <p className="text-sm text-ink-muted">
                    Registration is available to attendee accounts.
                  </p>
                )
              )}
              {user?.role === "exhibitor" && !session && (
                <Link
                  to={`/exhibitor/applications/${expoId}`}
                  className="action-link"
                >
                  View exhibitor application
                </Link>
              )}
            </div>
          )}
        </CatalogState>
      )}
    </aside>
  );
}
