import { FiArrowLeft } from "react-icons/fi";
import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import Loader from "../../components/common/Loader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import ExpoForm from "../../components/admin/expo/ExpoForm.jsx";
import { getExpo } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
export default function ExpoEditPage() {
  const { expoId } = useParams(),
    navigate = useNavigate(),
    { user } = useAuth();
  const [expo, setExpo] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getExpo(expoId)
      .then((value) => {
        if (active) setExpo(value);
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId]);
  if (error) return <ErrorState message={error} />;
  if (!expo) return <Loader label="Loading Expo" />;
  if (expo.createdBy !== user.id)
    return (
      <ErrorState
        title="Creator access required"
        message="Only the Expo creator can edit this Expo."
      />
    );
  return (
    <div className="space-y-6 wrap-anywhere">
      <Link
        to={`/admin/expos/${expoId}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" />
        Back to Expo
      </Link>
      <PageHeader title={`Edit ${expo.title}`} />
      <ExpoForm
        expo={expo}
        onSaved={() => navigate(`/admin/expos/${expoId}`)}
      />
    </div>
  );
}
