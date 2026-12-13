import api from "./api.js";

export async function getMySchedule(params = {}) {
  const response = await api.get("/attendees/my-schedule", { params });
  return response.data.data;
}
