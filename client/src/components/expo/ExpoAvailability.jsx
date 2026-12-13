import { usePublicResource } from "../../hooks/usePublicResource.js";
import { expoRegistrationState } from "../../hooks/useExpoTiming.js";
import { getExpoRegistrationAvailability } from "../../services/attendeeRegistrationService.js";
import StatusBadge from "../common/StatusBadge.jsx";

export default function ExpoAvailability({ expo, timing, showOpen = false }) {
  const published = !expo.status || expo.status === "published";
  const { data, error, isLoading } = usePublicResource(
    published && timing !== "ended" ? expo.id : null,
    () => getExpoRegistrationAvailability(expo.id),
  );
  if (!published && expo.status !== "completed")
    return showOpen ? "Closed" : null;
  const state = expoRegistrationState(timing, data);
  if (state === "ended") return <StatusBadge status="ended" label="Ended" />;
  return (
    <>
      {timing === "ongoing" && <StatusBadge status="ongoing" label="Ongoing" />}
      {state === "full" && <StatusBadge status="full" label="Fully booked" />}
      {state === "closed" && (timing !== "ongoing" || showOpen) && (
        <StatusBadge status="closed" label="Registration closed" />
      )}
      {showOpen && state === "open" && (
        <StatusBadge status="active" label="Open" />
      )}
      {showOpen &&
        !state &&
        (isLoading
          ? "Checking availability..."
          : error
            ? "Could not check availability"
            : null)}
    </>
  );
}
