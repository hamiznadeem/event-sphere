import { useEffect, useEffectEvent } from "react";
import { useRealtime } from "../context/RealtimeContext.jsx";

export const expoEvents = ["expo:updated", "expo:cancelled"];
export const scheduleEvents = [
  "schedule:updated",
  "session:updated",
  "session:cancelled",
];
export const boothEvents = ["booth:updated"];
export const allExpoEvents = [...expoEvents, ...scheduleEvents, ...boothEvents];
const analyticsEvents = ["analytics:updated"];

export function useExpoLive(
  expoId,
  onRefresh,
  { events = allExpoEvents, analytics = false, floorId } = {},
) {
  const { socket, connected, connectionVersion } = useRealtime();
  const refresh = useEffectEvent(onRefresh);
  const matchesEvent = useEffectEvent(
    (name, payload) =>
      events.includes(name) &&
      (!floorId || !payload.floorPlanId || payload.floorPlanId === floorId),
  );
  useEffect(() => {
    if (!socket || !connected || !/^[0-9a-f]{24}$/i.test(expoId ?? "")) return;
    const room = analytics ? "analytics" : "expo";
    const names = analytics ? analyticsEvents : allExpoEvents;
    const id = expoId.toLowerCase();
    let timer;
    let active = true;
    function scheduleRefresh(payload) {
      if (payload?.expoId !== id) return;
      // One refresh for a burst of events on the current Expo.
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (active) refresh();
      }, 250);
    }
    const listeners = names.map((name) => [
      name,
      (payload) => {
        if (analytics || (payload && matchesEvent(name, payload)))
          scheduleRefresh(payload);
      },
    ]);
    for (const [name, listener] of listeners) socket.on(name, listener);
    socket.timeout(5000).emit(`${room}:subscribe`, { expoId: id }, (error) => {
      if (!active || error) return;
      if (connectionVersion > 1) scheduleRefresh({ expoId: id });
    });
    return () => {
      active = false;
      clearTimeout(timer);
      for (const [name, listener] of listeners) socket.off(name, listener);
      if (socket.connected)
        socket
          .timeout(5000)
          .emit(`${room}:unsubscribe`, { expoId: id }, () => {});
    };
  }, [socket, connected, expoId, analytics, connectionVersion]);
}
