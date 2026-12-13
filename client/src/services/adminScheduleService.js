import api from "./api.js";

const data = (response) => response.data.data;
export const listSessions = async (params) =>
  data(await api.get("/sessions", { params }));
export const getSession = async (id) =>
  data(await api.get(`/sessions/${id}`)).session;
export const getSchedule = async (expoId, params) =>
  data(await api.get(`/expos/${expoId}/schedule`, { params }));
export const listExpoRegistrations = async (expoId, params) =>
  data(await api.get(`/expos/${expoId}/registrations`, { params }));
export const getExpoRegistrationSummary = async (expoId) =>
  data(await api.get(`/expos/${expoId}/registration-summary`));
export const getExpoRegistration = async (registrationId) =>
  data(await api.get(`/event-registrations/${registrationId}`)).registration;
export const checkInAttendee = async (expoId, registrationNumber) =>
  data(await api.post(`/expos/${expoId}/check-in`, { registrationNumber }))
    .registration;
export const cancelExpoRegistration = async (registrationId, reason) =>
  data(
    await api.patch(`/event-registrations/${registrationId}/cancel`, {
      reason,
    }),
  ).registration;
export const createSession = async (body) =>
  data(await api.post("/sessions", body)).session;
export const updateSession = async (id, body) =>
  data(await api.patch(`/sessions/${id}`, body)).session;
export const assignSpeakers = async (id, speakerIds) =>
  data(await api.patch(`/sessions/${id}/speakers`, { speakerIds })).session;
export const changeSessionStatus = async (id, action, body = {}) =>
  data(await api.patch(`/sessions/${id}/${action}`, body)).session;
export const deleteSession = async (id) =>
  data(await api.delete(`/sessions/${id}`));
export const listSpeakers = async (params) =>
  data(await api.get("/speakers", { params }));
export const getSpeaker = async (id) =>
  data(await api.get(`/speakers/${id}`)).speaker;
export const createSpeaker = async (body) =>
  data(await api.post("/speakers", body)).speaker;
export const updateSpeaker = async (id, body) =>
  data(await api.patch(`/speakers/${id}`, body)).speaker;
export const changeSpeakerStatus = async (id, isActive) =>
  data(await api.patch(`/speakers/${id}/status`, { isActive })).speaker;
export const deleteSpeaker = async (id) =>
  data(await api.delete(`/speakers/${id}`));
export const uploadSpeakerImage = async (id, file) => {
  const body = new FormData();
  body.append("profileImage", file);
  return data(await api.patch(`/speakers/${id}/image`, body)).speaker;
};
export const removeSpeakerImage = async (id) =>
  data(await api.delete(`/speakers/${id}/image`)).speaker;
export const listSessionRegistrations = async (id, params) =>
  data(await api.get(`/sessions/${id}/registrations`, { params }));
export const getSessionRegistration = async (id) =>
  data(await api.get(`/session-registrations/${id}`)).registration;
export const getSessionRegistrationSummary = async (id) =>
  data(await api.get(`/sessions/${id}/registration-summary`));
export const cancelSessionRegistration = async (id, reason) =>
  data(await api.patch(`/session-registrations/${id}/cancel`, { reason }))
    .registration;
