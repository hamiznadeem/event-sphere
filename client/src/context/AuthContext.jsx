import { createContext, useContext, useEffect, useRef, useState } from "react";
import * as authService from "../services/authService.js";
import { getApiError, onSessionExpired } from "../services/api.js";

const AuthContext = createContext(null);
export function useAuth() {
  return useContext(AuthContext);
}
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setInitializing] = useState(true);
  const [error, setError] = useState("");
  const version = useRef(0);
  const restoring = useRef(null);

  function clearSession() {
    version.current += 1;
    setUser(null);
    setError("");
    setInitializing(false);
  }
  async function refreshUser({ background = false } = {}) {
    const current = ++version.current;
    if (!background) setInitializing(true);
    setError("");
    try {
      const result = await authService.getMe();
      if (version.current === current) {
        setUser((existing) =>
          existing?.id === result.data.user.id
            ? { ...existing, ...result.data.user }
            : result.data.user,
        );
      }
      return result.data.user;
    } catch (failure) {
      if (
        version.current === current &&
        (!background || failure.response?.status === 401)
      ) {
        setUser(null);
        if (failure.response?.status !== 401)
          setError(getApiError(failure).message);
      }
      return null;
    } finally {
      if (version.current === current) setInitializing(false);
    }
  }
  function updateProfileUser(profile) {
    if (!profile?.id) return;
    setUser((existing) => {
      if (existing?.id !== profile.id) return existing;
      if (
        profile.updatedAt &&
        existing.profileUpdatedAt &&
        profile.updatedAt < existing.profileUpdatedAt
      ) {
        return existing;
      }
      return {
        ...existing,
        name: profile.name ?? existing.name,
        profileUpdatedAt: profile.updatedAt ?? existing.profileUpdatedAt,
        profileImage: Object.hasOwn(profile, "profileImage")
          ? profile.profileImage
          : existing.profileImage,
      };
    });
  }
  useEffect(() => {
    let active = true;
    const current = version.current;
    // Share the initial request across StrictMode's effect replay.
    restoring.current ||= authService.getMe();
    restoring.current
      .then((result) => {
        if (active && current === version.current) setUser(result.data.user);
      })
      .catch((failure) => {
        if (
          active &&
          current === version.current &&
          failure.response?.status !== 401
        )
          setError(getApiError(failure).message);
      })
      .finally(() => {
        if (active && current === version.current) setInitializing(false);
      });
    const unsubscribe = onSessionExpired(clearSession);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function login(credentials) {
    const current = ++version.current;
    try {
      const result = await authService.login(credentials);
      if (current === version.current) {
        setUser(result.data.user);
        setError("");
      }
      return result.data.user;
    } finally {
      if (current === version.current) setInitializing(false);
    }
  }

  async function logout() {
    try {
      await authService.logout();
    } catch (failure) {
      if (failure.response?.status !== 401) throw failure;
    }
    clearSession();
  }
  return (
    <AuthContext.Provider
      value={{
        user,
        isInitializing,
        error,
        login,
        logout,
        refreshUser,
        updateProfileUser,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
