import { useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { recordIntentionalBoothView } from "../services/boothViewService.js";

export function useBoothView(expoId) {
  const auth = useAuth();
  const attendeeId = auth?.user?.role === "attendee" ? auth.user.id : null;
  const active = useRef(null);

  useEffect(() => {
    if (!attendeeId) return;
    const controller = new AbortController();
    active.current = { attendeeId, expoId, controller, pending: new Set() };
    return () => {
      controller.abort();
      active.current = null;
    };
  }, [attendeeId, expoId]);

  function record(boothId) {
    const view = active.current;
    if (
      !view ||
      view.attendeeId !== attendeeId ||
      view.expoId !== expoId ||
      view.pending.has(boothId)
    )
      return;
    view.pending.add(boothId);
    void recordIntentionalBoothView(expoId, boothId, view.controller.signal)
      .catch(() => {
        // An optional view must not interrupt looking at the floor plan.
      })
      .finally(() => view.pending.delete(boothId));
  }

  return { record, attendee: Boolean(attendeeId) };
}
