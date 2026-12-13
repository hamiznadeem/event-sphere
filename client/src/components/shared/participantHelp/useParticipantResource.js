import { useEffect, useState } from "react";
import { useRealtime } from "../../../context/RealtimeContext.jsx";
import { getApiError } from "../../../services/api.js";

export function useParticipantResource(load, relatedType, relatedId) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const { socket, connectionVersion } = useRealtime() ?? {};
  useEffect(() => {
    if (!relatedType || !socket) return undefined;
    let timer;
    function onNotice({ notification } = {}) {
      if (
        notification?.relatedType !== relatedType ||
        (relatedId && notification.relatedId !== relatedId)
      )
        return;
      clearTimeout(timer);
      timer = setTimeout(() => setRevision((value) => value + 1), 160);
    }
    socket.on("notification:new", onNotice);
    return () => {
      clearTimeout(timer);
      socket.off("notification:new", onNotice);
    };
  }, [socket, relatedType, relatedId]);
  const reconnect = relatedType ? connectionVersion : undefined;
  useEffect(() => {
    if (!load) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const data = await load();
        if (active) setResult({ load, revision, reconnect, data });
      } catch (error) {
        if (active)
          setResult({
            load,
            revision,
            reconnect,
            error: getApiError(error).message,
          });
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load, revision, reconnect]);
  const ready =
    result?.load === load &&
    result?.revision === revision &&
    result?.reconnect === reconnect;
  return {
    loading: Boolean(load) && !ready,
    data: ready ? result?.data : null,
    error: ready ? result?.error : "",
    refresh: () => setRevision((value) => value + 1),
  };
}
