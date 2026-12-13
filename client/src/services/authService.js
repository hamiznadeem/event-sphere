import api from "./api.js";

const publicRequest = { skipSessionExpiry: true };
export async function login({ email, password }) {
  return (
    await api.post(
      "/auth/login",
      { email: email.trim().toLowerCase(), password },
      publicRequest,
    )
  ).data;
}
export async function register({ name, email, password, role }) {
  return (
    await api.post(
      "/auth/register",
      { name: name.trim(), email: email.trim().toLowerCase(), password, role },
      publicRequest,
    )
  ).data;
}
export async function getMe() {
  return (await api.get("/auth/me", publicRequest)).data;
}
export async function logout() {
  return (await api.post("/auth/logout")).data;
}
export async function forgotPassword({ email }) {
  return (
    await api.post(
      "/auth/forgot-password",
      { email: email.trim().toLowerCase() },
      publicRequest,
    )
  ).data;
}
export async function resetPassword({ token, password }) {
  return (
    await api.post("/auth/reset-password", { token, password }, publicRequest)
  ).data;
}
