import { matchPath, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import Loader from "../common/Loader.jsx";
import ErrorState from "../common/ErrorState.jsx";
export default function ProtectedRoute({ roles }) {
  const auth = useAuth();
  const { pathname, search } = useLocation();
  if (auth?.isInitializing)
    return (
      <main className="p-8">
        <Loader label="Restoring your session" />
      </main>
    );
  if (auth?.error)
    return (
      <main className="p-8">
        <ErrorState
          heading="h1"
          title="Session unavailable"
          message={auth.error}
          onRetry={auth.refreshUser}
        />
      </main>
    );
  if (!auth?.user) {
    const passId =
      pathname === "/attendee/registrations"
        ? new URLSearchParams(search).get("registrationId")
        : null;
    const applicationExpoId = matchPath(
      "/exhibitor/applications/:expoId",
      pathname,
    )?.params.expoId;
    const state = passId
      ? { passId }
      : applicationExpoId
        ? { applicationExpoId }
        : null;
    return <Navigate to="/login" replace state={state} />;
  }
  if (roles && !roles.includes(auth.user.role))
    return (
      <main className="p-8">
        <ErrorState
          heading="h1"
          title="Access denied"
          message="Your account does not have access to this area."
        />
      </main>
    );
  return <Outlet />;
}
