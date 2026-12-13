import api from "./api.js";

const publicExpo = (expoId) => `/expos/public/${expoId}`;
export const isPublicId = (value) =>
  typeof value === "string" && /^[0-9a-f]{24}$/i.test(value);

export const getAttendeeDashboard = async () =>
  (await api.get("/dashboard/attendee")).data.data;

export const listPastExpos = async (page) =>
  (await api.get("/expos/public/past", { params: { page } })).data.data;

export const listDiscoverableExpos = async (params) =>
  (await api.get("/expos/public", { params })).data.data;

export const getDiscoverableExpo = async (expoId) =>
  (await api.get(publicExpo(expoId))).data.data.expo;

export const listExpoExhibitors = async (expoId, params) =>
  (await api.get(`${publicExpo(expoId)}/exhibitors`, { params })).data.data;

export const getExpoExhibitor = async (expoId, exhibitorId) =>
  (await api.get(`${publicExpo(expoId)}/exhibitors/${exhibitorId}`)).data.data
    .exhibitor;

export const listPublishedFloorPlans = async (expoId) =>
  (await api.get(`${publicExpo(expoId)}/floorplans`)).data.data.floorPlans;

export const getPublishedFloorPlan = async (expoId, floorPlanId) =>
  (await api.get(`${publicExpo(expoId)}/floorplans/${floorPlanId}`)).data.data;

export async function findPublishedExhibitorBooth(expoId, exhibitorId) {
  const floors = await listPublishedFloorPlans(expoId);
  // The contract permits one active allocation per exhibitor and Expo.
  for (const floor of floors) {
    if (!floor.availability?.allocated) continue;
    try {
      const { booths } = await getPublishedFloorPlan(expoId, floor.id);
      const booth = booths.find((item) => item.exhibitor?.id === exhibitorId);
      if (booth) return { booth, floor };
    } catch (failure) {
      if (failure.response?.status !== 404) throw failure;
      // A published floor can disappear between the list and its detail read.
    }
  }
  return null;
}

export async function getExpoSchedule(expoId, params) {
  const path = `${publicExpo(expoId)}/schedule`;
  const response = params
    ? await api.get(path, { params })
    : await api.get(path);
  return response.data.data;
}

export const getExpoSession = async (expoId, sessionId) =>
  (await api.get(`${publicExpo(expoId)}/sessions/${sessionId}`)).data.data
    .session;

export const listExpoSessions = async (expoId, params) =>
  (await api.get(`${publicExpo(expoId)}/sessions`, { params })).data.data;

export const listPublicSpeakers = async (expoId) =>
  (await api.get(publicExpo(expoId) + "/speakers")).data.data;
