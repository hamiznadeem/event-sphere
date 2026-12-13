import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext.jsx";
import api from "../services/api.js";
import { fetchProfile } from "../services/accountService.js";
import { getUnreadCount } from "../services/notificationService.js";

const initial = {
  socket: null,
  connected: false,
  connectionVersion: 0,
  notificationRevision: 0,
  unreadCount: null,
  applyNotificationChange: () => {},
};
const RealtimeContext = createContext(initial);
const noticeEvents = [
  "notification:new",
  "notification:read",
  "notification:read-all",
  "notification:deleted",
  "notification:unread-count",
];

export function useRealtime() {
  return useContext(RealtimeContext);
}

export function RealtimeProvider({ children }) {
  const userId = useAuth()?.user?.id;
  return userId ? (
    <RealtimeSession key={userId} userId={userId}>
      {children}
    </RealtimeSession>
  ) : (
    children
  );
}

function RealtimeSession({ children, userId }) {
  const { refreshUser, updateProfileUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [connectionVersion, setConnectionVersion] = useState(0);
  const [notificationRevision, setNotificationRevision] = useState(0);
  const [unreadCount, setUnreadCount] = useState(null);
  const noticeVersion = useRef(0);
  const applyProfile = useEffectEvent((profile) => updateProfileUser(profile));
  const verifySession = useEffectEvent(() => refreshUser({ background: true }));

  function applyNotificationChange(data) {
    if (Number.isInteger(data?.unreadCount)) {
      noticeVersion.current += 1;
      setUnreadCount(data.unreadCount);
    }
    setNotificationRevision((value) => value + 1);
  }

  useEffect(() => {
    let active = true;
    let connection;
    let checkingSession = false;
    let hasConnected = false;
    function reconcileCount() {
      const version = ++noticeVersion.current;
      getUnreadCount()
        .then((count) => {
          if (active && version === noticeVersion.current)
            setUnreadCount(count);
        })
        .catch(() => {});
    }
    function onConnect() {
      setConnected(true);
      setConnectionVersion((value) => value + 1);
      if (hasConnected) reconcileCount();
      hasConnected = true;
    }
    async function recheck(reconnect = false) {
      if (!active || checkingSession) return;
      checkingSession = true;
      try {
        const user = await verifySession();
        if (reconnect && active && user?.id === userId) connection.connect();
      } finally {
        checkingSession = false;
      }
    }
    function onDisconnect(reason) {
      setConnected(false);
      if (reason === "io server disconnect") void recheck(true);
    }
    function onConnectError(error) {
      setConnected(false);
      if (error.message === "Authentication required") void recheck();
    }
    // StrictMode replays effects before this timer creates a connection.
    const start = setTimeout(async () => {
      reconcileCount();
      fetchProfile()
        .then((profile) => {
          if (active) applyProfile(profile);
        })
        .catch(() => {});
      const client = await import("socket.io-client").catch(() => null);
      if (!active || !client) return;
      const origin =
        import.meta.env.VITE_SOCKET_URL ||
        new URL(api.defaults.baseURL, window.location.origin).origin;
      connection = client.io(origin, {
        autoConnect: false,
        withCredentials: true,
        closeOnBeforeunload: true,
      });
      connection.on("connect", onConnect);
      connection.on("disconnect", onDisconnect);
      connection.on("connect_error", onConnectError);
      for (const name of noticeEvents)
        connection.on(name, applyNotificationChange);
      setSocket(connection);
      connection.connect();
    }, 0);
    return () => {
      active = false;
      clearTimeout(start);
      if (!connection) return;
      connection.off("connect", onConnect);
      connection.off("disconnect", onDisconnect);
      connection.off("connect_error", onConnectError);
      for (const name of noticeEvents)
        connection.off(name, applyNotificationChange);
      connection.disconnect();
    };
  }, [userId]);

  return (
    <RealtimeContext.Provider
      value={{
        socket,
        connected,
        connectionVersion,
        notificationRevision,
        unreadCount,
        applyNotificationChange,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}
