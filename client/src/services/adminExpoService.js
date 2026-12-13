import api from "./api.js";
export function expoImageUrl(path) {
  return path
    ? new URL(path, new URL(api.defaults.baseURL).origin).toString()
    : "";
}
export async function listExpos(params) {
  return (await api.get("/expos", { params })).data.data;
}
export async function getExpo(id) {
  return (await api.get(`/expos/${id}`)).data.data.expo;
}
export async function createExpo(fields) {
  return (await api.post("/expos", fields)).data.data.expo;
}
export async function updateExpo(id, fields) {
  return (await api.patch(`/expos/${id}`, fields)).data.data.expo;
}
export async function transitionExpo(id, action) {
  return (await api.patch(`/expos/${id}/${action}`)).data.data.expo;
}
export async function deleteExpo(id) {
  return (await api.delete(`/expos/${id}`)).data;
}
export async function uploadBanner(id, file) {
  const form = new FormData();
  form.append("bannerImage", file);
  return (await api.patch(`/expos/${id}/banner`, form)).data.data;
}
export async function removeBanner(id) {
  return (await api.delete(`/expos/${id}/banner`)).data.data;
}
