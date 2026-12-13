import api from "./api.js";

const data = (response) => response.data.data;

export const participationApi = {
  listExpos: (params = {}) => api.get("/expos/public", { params }).then(data),
  getExpo: (expoId) =>
    api.get(`/expos/public/${expoId}`).then((response) => data(response).expo),
  listApplications: (params = {}) =>
    api.get("/applications/my", { params }).then(data),
  getApplication: (id) =>
    api
      .get(`/applications/my/${id}`)
      .then((response) => data(response).application),
  submitApplication: (values) =>
    api
      .post("/applications", values)
      .then((response) => data(response).application),
  withdrawApplication: (id) =>
    api
      .patch(`/applications/my/${id}/withdraw`)
      .then((response) => data(response).application),
  listReservations: (params = {}) =>
    api.get("/reservations/my", { params }).then(data),
  getReservation: (id) =>
    api
      .get(`/reservations/my/${id}`)
      .then((response) => data(response).reservation),
  reserveBooth: (values) =>
    api
      .post("/reservations", values)
      .then((response) => data(response).reservation),
  cancelReservation: (id, cancellationReason) =>
    api
      .patch(`/reservations/my/${id}/cancel`, { cancellationReason })
      .then((response) => data(response).reservation),
  listFloorPlans: (expoId) =>
    api
      .get(`/expos/public/${expoId}/floorplans`)
      .then((response) => data(response).floorPlans),
  getFloorPlan: (expoId, floorPlanId) =>
    api.get(`/expos/public/${expoId}/floorplans/${floorPlanId}`).then(data),
  getBooth: (expoId, boothId) =>
    api
      .get(`/expos/public/${expoId}/booths/${boothId}`)
      .then((response) => data(response).booth),
  listEligibleBooths: (expoId, params = {}) =>
    api.get(`/booths/available/${expoId}`, { params }).then(data),
};
