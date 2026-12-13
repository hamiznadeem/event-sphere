import api from "./api.js";

export const floorApi = {
  expo: (id) => api.get(`/expos/${id}`).then(({ data }) => data.data.expo),
  list: (params) =>
    api.get("/floorplans", { params }).then(({ data }) => data.data),
  detail: (id) => api.get(`/floorplans/${id}`).then(({ data }) => data.data),
  create: (body) =>
    api.post("/floorplans", body).then(({ data }) => data.data.floorPlan),
  update: (id, body) =>
    api
      .patch(`/floorplans/${id}`, body)
      .then(({ data }) => data.data.floorPlan),
  remove: (id) => api.delete(`/floorplans/${id}`),
  publish: (id) => api.patch(`/floorplans/${id}/publish`),
  unpublish: (id) => api.patch(`/floorplans/${id}/unpublish`),
  image: (id, file) => {
    const body = new FormData();
    body.append("backgroundImage", file);
    return api.patch(`/floorplans/${id}/image`, body);
  },
  removeImage: (id) => api.delete(`/floorplans/${id}/image`),
  imageUrl: (path) =>
    path
      ? new URL(
          path,
          new URL(api.defaults.baseURL, window.location.origin).origin,
        ).toString()
      : "",
};
export const boothApi = {
  list: (params) =>
    api.get("/booths", { params }).then(({ data }) => data.data),
  detail: (id) => api.get(`/booths/${id}`).then(({ data }) => data.data),
  create: (body) => api.post("/booths", body),
  update: (id, body) => api.patch(`/booths/${id}`, body),
  remove: (id) => api.delete(`/booths/${id}`),
  enable: (id) => api.patch(`/booths/${id}/enable`),
  disable: (id) => api.patch(`/booths/${id}/disable`),
};
export const reservationApi = {
  list: (params) =>
    api.get("/reservations", { params }).then(({ data }) => data.data),
  detail: (id) =>
    api.get(`/reservations/${id}`).then(({ data }) => data.data.reservation),
  approve: (id) => api.patch(`/reservations/${id}/approve`),
  reject: (id, rejectionReason) =>
    api.patch(`/reservations/${id}/reject`, { rejectionReason }),
  cancel: (id, cancellationReason) =>
    api.patch(`/reservations/${id}/cancel`, { cancellationReason }),
  allocate: (boothId, applicationId, notes) =>
    api.post("/reservations/allocate", {
      boothId,
      applicationId,
      ...(notes ? { notes } : {}),
    }),
  approvedApplications: (expoId, page = 1) =>
    api
      .get("/applications", {
        params: { expoId, status: "approved", page, limit: 20 },
      })
      .then(({ data }) => data.data),
};
