import { FiArrowLeft } from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Alert from "../../components/common/Alert.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import SessionForm from "../../components/admin/schedule/SessionForm.jsx";
import { getExpo } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
export default function SessionCreatePage() {
  const { expoId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [expo, setExpo] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    getExpo(expoId)
      .then((value) => {
        if (live) setExpo(value);
      })
      .catch((failure) => {
        if (live) setError(getApiError(failure).message);
      });
    return () => {
      live = false;
    };
  }, [expoId]);
  if (error)
    return (
      <Alert tone="error" title="Expo unavailable">
        {error}
      </Alert>
    );
  if (!expo) return <Loader label="Loading Expo" />;
  if (expo.createdBy !== user?.id)
    return (
      <Alert tone="error" title="Creator access required">
        Only the Expo creator can add sessions.
      </Alert>
    );
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <Link
        to={`/admin/expos/${expoId}/schedule`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" />
        Back to schedule
      </Link>
      <PageHeader title="Create session" description={expo.title} />
      <SessionForm
        expoId={expoId}
        timezone={expo.timezone}
        onSaved={(session) =>
          navigate(`/admin/expos/${expoId}/schedule/${session.id}/edit`)
        }
      />
    </div>
  );
}
