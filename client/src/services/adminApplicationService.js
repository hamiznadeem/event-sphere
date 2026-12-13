import api from "./api.js";
export async function listApplications(params) {
  return (await api.get("/applications", { params })).data.data;
}
export async function getApplication(id) {
  return (await api.get(`/applications/${id}`)).data.data.application;
}
export async function approveApplication(id) {
  return (await api.patch(`/applications/${id}/approve`)).data.data.application;
}
export async function rejectApplication(id, rejectionReason) {
  return (await api.patch(`/applications/${id}/reject`, { rejectionReason }))
    .data.data.application;
}
export async function downloadApplicationDocument(exhibitorId, documentId) {
  return (
    await api.get(
      `/exhibitors/${exhibitorId}/documents/${documentId}/download`,
      { responseType: "blob" },
    )
  ).data;
}
