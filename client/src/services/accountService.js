import api from "./api.js";

const profilePath = "/users/profile";
const preferencesPath = "/notifications/preferences";
const consentPath = "/analytics/consent";

export async function fetchProfile() {
  return (await api.get(profilePath)).data.data.user;
}

export async function saveProfile(fields) {
  return (await api.patch(profilePath, fields)).data.data.user;
}

export async function uploadProfilePicture(file) {
  const body = new FormData();
  body.set("profileImage", file);
  return (await api.patch(`${profilePath}/image`, body)).data.data.user;
}

export async function removeProfilePicture() {
  return (await api.delete(`${profilePath}/image`)).data.data;
}

export async function changePassword({ currentPassword, newPassword }) {
  return (
    await api.patch("/auth/change-password", { currentPassword, newPassword })
  ).data;
}

export async function fetchNotificationPreferences() {
  return (await api.get(preferencesPath)).data.data.preferences;
}

export async function saveNotificationPreferences(preferences) {
  return (await api.patch(preferencesPath, preferences)).data.data.preferences;
}

export async function fetchAnalyticsConsent() {
  return (await api.get(consentPath)).data.data;
}

export async function saveAnalyticsConsent(allowed) {
  return (await api.patch(consentPath, { allowed })).data.data;
}

export function profileImageUrl(path) {
  if (
    typeof path !== "string" ||
    !/^\/uploads\/profiles\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/i.test(path)
  )
    return undefined;
  const apiUrl = new URL(api.defaults.baseURL, window.location.origin);
  return new URL(path, apiUrl.origin).href;
}
