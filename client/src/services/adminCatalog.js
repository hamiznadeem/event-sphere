import { PUBLIC_SIGNUP_ROLES } from "../constants/roles.js";
import api from "./api.js";

export async function fetchAdminDashboard() {
  return (await api.get("/dashboard/admin")).data.data;
}
export async function fetchAdminUsers({
  role,
  isActive,
  search,
  ...pagination
}) {
  // Optional enum filters must be absent when no filter is selected.
  const params = {
    ...pagination,
    ...(role && { role }),
    ...(isActive && { isActive }),
    ...(search?.trim() && { search: search.trim() }),
  };
  return (await api.get("/users", { params })).data.data;
}
export async function fetchAdminUser(id) {
  return (await api.get(`/users/${id}`)).data.data.user;
}
export async function createAdmin(values) {
  return (await api.post("/users/admins", values)).data.data.user;
}

export async function updateAdmin(id, values) {
  return (await api.patch("/users/admins/" + id, values)).data.data.user;
}

export async function changeAdminUserStatus(id, isActive, role) {
  const base = role === "admin" ? "/users/admins" : "/users";
  return (await api.patch(`${base}/${id}/status`, { isActive })).data.data.user;
}

export function readUserFilters(params) {
  const positive = (value, fallback, max) =>
    /^\d+$/.test(value || "") && Number(value) >= 1 && Number(value) <= max
      ? Number(value)
      : fallback;
  return {
    search: [...(params.get("search") || "")].slice(0, 100).join(""),
    role: ["admin", "exhibitor", "attendee"].includes(params.get("role"))
      ? params.get("role")
      : "",
    isActive: ["true", "false"].includes(params.get("isActive"))
      ? params.get("isActive")
      : "",
    sort: params.get("sort") === "oldest" ? "oldest" : "newest",
    page: positive(
      params.get("page"),
      1,
      Math.floor(Number.MAX_SAFE_INTEGER / 100),
    ),
    limit: positive(params.get("limit"), 10, 100),
  };
}
export function canManageUserStatus(user, actorId) {
  // Mirrors target eligibility only; this is not caller authentication/authorization.
  return Boolean(
    user &&
    (PUBLIC_SIGNUP_ROLES.includes(user.role) ||
      (user.role === "admin" && actorId && user.id && user.id !== actorId)),
  );
}
export function formatUserDate(value) {
  return value
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(value))
    : "Never signed in";
}
