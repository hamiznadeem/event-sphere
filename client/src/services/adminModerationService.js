import api from "./api.js";

export const feedbackApi = {
  list: (params) => api.get("/feedback", { params }).then((r) => r.data.data),
  get: (id) => api.get(`/feedback/${id}`).then((r) => r.data.data.feedback),
  hide: (id, reason) =>
    api
      .patch(`/feedback/${id}/hide`, { reason })
      .then((r) => r.data.data.feedback),
  restore: (id) =>
    api.patch(`/feedback/${id}/restore`, {}).then((r) => r.data.data.feedback),
};
export const supportApi = {
  list: (params) =>
    api.get("/support/tickets", { params }).then((r) => r.data.data),
  get: (id) =>
    api.get(`/support/tickets/${id}`).then((r) => r.data.data.ticket),
  replies: (id, params) =>
    api
      .get(`/support/tickets/${id}/replies`, { params })
      .then((r) => r.data.data),
  reply: (id, message) =>
    api
      .post(`/support/tickets/${id}/replies`, { message })
      .then((r) => r.data.data.reply),
  priority: (id, priority) =>
    api
      .patch(`/support/tickets/${id}/priority`, { priority })
      .then((r) => r.data.data.ticket),
  assign: (id, adminId) =>
    api
      .patch(`/support/tickets/${id}/assign`, { adminId })
      .then((r) => r.data.data.ticket),
  status: (id, status, resolutionNote) =>
    api
      .patch(`/support/tickets/${id}/status`, {
        status,
        ...(resolutionNote ? { resolutionNote } : {}),
      })
      .then((r) => r.data.data.ticket),
  reopen: (id) =>
    api
      .patch(`/support/tickets/${id}/reopen`, {})
      .then((r) => r.data.data.ticket),
  close: (id) =>
    api
      .patch(`/support/tickets/${id}/close`, {})
      .then((r) => r.data.data.ticket),
};
export const analyticsApi = {
  feedback: (expoId) =>
    api.get(`/analytics/expos/${expoId}/feedback`).then((r) => r.data.data),
  support: () => api.get("/analytics/support").then((r) => r.data.data),
  report: (expoId, reportType, params) =>
    api
      .get(`/analytics/expos/${expoId}/${reportType}`, { params })
      .then((r) => r.data.data),
  export: (expoId, params) =>
    api
      .get(`/analytics/expos/${expoId}/export`, {
        params,
        responseType: "blob",
      })
      .then((r) => r.data),
};
