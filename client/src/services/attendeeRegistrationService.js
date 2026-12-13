import api from "./api.js";
import { fetchProfile } from "./accountService.js";

export async function getExpoRegistrationAvailability(expoId) {
  const response = await api.get(
    `/expos/public/${expoId}/registration-availability`,
  );
  return response.data.data;
}

export async function getMyExpoRegistration(expoId) {
  const response = await api.get(`/expos/${expoId}/my-registration`);
  return response.data.data;
}

export async function getRegistrationProfile() {
  try {
    return (await api.get("/attendees/profile")).data.data.profile;
  } catch (error) {
    // New accounts have a user record before an attendee profile is created.
    if (error.response?.status !== 404) throw error;
    return { user: await fetchProfile() };
  }
}

export async function registerForExpo(expoId, visit) {
  const { phone, organization, jobTitle, purpose, acceptTerms } = visit;
  // The server also waits for the email provider after reserving a place.
  const response = await api.post(
    `/expos/${expoId}/register`,
    {
      phone,
      organization,
      jobTitle,
      purpose,
      acceptTerms,
    },
    { timeout: 35000 },
  );
  return response.data.data;
}

export async function listMyEventRegistrations(params = {}) {
  const response = await api.get("/event-registrations/my", { params });
  return response.data.data;
}

export async function getMyEventRegistration(registrationId) {
  const response = await api.get(`/event-registrations/my/${registrationId}`);
  return response.data.data.registration;
}

export async function cancelMyEventRegistration(registrationId, reason) {
  const response = await api.patch(
    `/event-registrations/my/${registrationId}/cancel`,
    reason ? { reason } : {},
  );
  return response.data.data.registration;
}

export async function getSessionRegistrationAvailability(expoId, sessionId) {
  const response = await api.get(
    `/expos/public/${expoId}/sessions/${sessionId}/registration-availability`,
  );
  return response.data.data;
}

export async function getMySessionRegistrationStatus(sessionId) {
  const response = await api.get(`/sessions/${sessionId}/my-registration`);
  return response.data.data;
}

export async function registerForSession(sessionId) {
  const response = await api.post(`/sessions/${sessionId}/register`, {});
  return response.data.data.registration;
}

export async function listMySessionRegistrations(params = {}) {
  const response = await api.get("/session-registrations/my", { params });
  return response.data.data;
}

export async function getMySessionRegistration(registrationId) {
  const response = await api.get(`/session-registrations/my/${registrationId}`);
  return response.data.data.registration;
}

export async function cancelMySessionRegistration(registrationId, reason) {
  const response = await api.patch(
    `/session-registrations/my/${registrationId}/cancel`,
    reason ? { reason } : {},
  );
  return response.data.data.registration;
}
