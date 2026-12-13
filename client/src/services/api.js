import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  timeout: 15000,
});

// Login failures are form errors, not expiration of an existing protected session.
const sessionListeners = new Set();
export function onSessionExpired(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.skipSessionExpiry) {
      sessionListeners.forEach((listener) => listener());
    }
    return Promise.reject(error);
  },
);

export function getApiError(error, allowedFields = []) {
  const status = error.response?.status;
  const body = error.response?.data;
  let message = "The request could not be completed. Please try again.";
  if (!status)
    message =
      error.code === "ECONNABORTED"
        ? "The request timed out. Please try again."
        : "The service could not be reached. Check your connection and try again.";
  else if (status >= 500)
    message = "The service is temporarily unavailable. Please try again.";
  else if (typeof body?.message === "string") message = body.message;
  const errors = {};
  if (Array.isArray(body?.errors)) {
    for (const item of body.errors) {
      if (
        allowedFields.includes(item.field) &&
        typeof item.message === "string"
      )
        errors[item.field] = item.message;
    }
  }
  return { message, errors };
}
export default api;
