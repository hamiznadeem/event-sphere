import { useState } from "react";
import { getApiError } from "../services/api.js";

export default function useLogout(auth) {
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await auth.logout();
    } catch (error) {
      setLogoutError(getApiError(error).message);
    } finally {
      setLoggingOut(false);
    }
  }
  return { handleLogout, loggingOut, logoutError };
}
