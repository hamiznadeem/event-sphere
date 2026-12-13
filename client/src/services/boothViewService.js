import api from "./api.js";
import { fetchAnalyticsConsent } from "./accountService.js";
import { getMyExpoRegistration } from "./attendeeRegistrationService.js";
import { isPublicId } from "./attendeeDiscoveryService.js";

export async function recordIntentionalBoothView(expoId, boothId, signal) {
  if (!isPublicId(expoId) || !isPublicId(boothId) || signal?.aborted) return;

  // Read consent for each intentional view. The POST checks it again in the
  // same transaction that records the view, even if consent changes mid-request.
  const consent = await fetchAnalyticsConsent();
  if (consent.allowed !== true || signal?.aborted) return;
  const registration = await getMyExpoRegistration(expoId);
  if (registration.isRegistered !== true || signal?.aborted) return;
  return (
    await api.post(
      "/analytics/events",
      { eventType: "booth_view", expoId, boothId },
      { signal },
    )
  ).data.data;
}
