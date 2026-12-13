import { useParams } from "react-router-dom";
import ApplicationDetails from "../../components/admin/ApplicationDetails.jsx";

export default function ApplicationReviewPage() {
  const { expoId, applicationId } = useParams();
  return (
    <ApplicationDetails
      key={applicationId}
      expoId={expoId}
      applicationId={applicationId}
    />
  );
}
