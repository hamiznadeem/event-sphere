import api from "./api.js";

export async function listNotifications(params) {
  return (await api.get("/notifications/my", { params })).data.data;
}

export async function getNotification(id) {
  return (await api.get(`/notifications/${id}`)).data.data.notification;
}

export async function getUnreadCount() {
  return (await api.get("/notifications/unread-count")).data.data.unreadCount;
}

export async function readNotification(id) {
  return (await api.patch(`/notifications/${id}/read`, {})).data.data;
}

export async function readAllNotifications() {
  return (await api.patch("/notifications/read-all", {})).data.data;
}

export async function dismissNotification(id) {
  return (await api.delete(`/notifications/${id}`)).data.data;
}
