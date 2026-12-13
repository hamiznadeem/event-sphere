import { FiArrowLeft } from "react-icons/fi";
import { useNavigate, Link } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import ExpoForm from "../../components/admin/expo/ExpoForm.jsx";
export default function ExpoCreatePage() {
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      <Link
        to="/admin/expos"
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" />
        All Expos
      </Link>
      <PageHeader
        title="Create Expo"
        description="Save a draft, then add a banner and publish when ready."
      />
      <ExpoForm onSaved={(expo) => navigate(`/admin/expos/${expo.id}`)} />
    </div>
  );
}
