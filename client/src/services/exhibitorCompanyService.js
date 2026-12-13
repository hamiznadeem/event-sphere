import api from "./api.js";

export async function getExhibitorDashboard() {
  return (await api.get("/dashboard/exhibitor")).data.data;
}

export async function getOwnExpoAnalytics(expoId) {
  return (await api.get(`/analytics/exhibitor/expos/${expoId}`)).data.data;
}

export async function getCompanyProfile() {
  return (await api.get("/exhibitors/profile")).data.data.exhibitor;
}

export async function createCompanyProfile(fields) {
  return (await api.post("/exhibitors/profile", fields)).data.data.exhibitor;
}

export async function updateCompanyProfile(fields) {
  return (await api.patch("/exhibitors/profile", fields)).data.data.exhibitor;
}

export async function uploadCompanyLogo(file) {
  const form = new FormData();
  form.append("logo", file);
  return (await api.patch("/exhibitors/profile/logo", form)).data.data.logo;
}

export async function removeCompanyLogo() {
  return (await api.delete("/exhibitors/profile/logo")).data.data.logo;
}

export function companyLogoUrl(path) {
  return path
    ? new URL(path, new URL(api.defaults.baseURL).origin).toString()
    : "";
}
