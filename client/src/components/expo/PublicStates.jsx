import { Link } from "react-router-dom";
import PageMeta from "../common/PageMeta.jsx";
import ErrorState from "../common/ErrorState.jsx";
import Loader from "../common/Loader.jsx";
export function CatalogState({ isLoading, error, onRetry, children }) {
  if (isLoading) return <Loader label="Loading public information" />;
  if (error)
    return (
      <ErrorState
        message="Public information could not be loaded. Please try again later."
        onRetry={onRetry}
      />
    );
  return children;
}
export function Unavailable({
  title = "Expo unavailable",
  to = "/expos",
  label = "Explore expos",
}) {
  return (
    <div className="space-y-6">
      <PageMeta
        title={title}
        description="This EventSphere resource is unavailable."
      />
      <h1 className="text-3xl font-semibold">{title}</h1>
      <ErrorState
        heading="h2"
        title="We could not find this information"
        message={
          title === "Expo unavailable"
            ? "This Expo may have ended, been unpublished or moved. Check the link or explore other Expos."
            : "The link may be incorrect, the resource may be unavailable, or it may belong to another Expo."
        }
        action={
          <Link className="action-link" to={to}>
            {label}
          </Link>
        }
      />
    </div>
  );
}
