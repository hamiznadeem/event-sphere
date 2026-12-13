import { useEffect, useState } from "react";

// Recheck a page left open across a deadline, start or end without polling.
export function useExpoTiming(expo) {
  const [now, setNow] = useState(Date.now);
  const start = Date.parse(expo?.startDate);
  const end = Date.parse(expo?.endDate);
  const deadline = Date.parse(expo?.registrationDeadline);
  const next = Math.min(...[start, end, deadline].filter((time) => time > now));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(2147483647, Math.max(0, next - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [next, now]);
  if (expo?.timing === "ended" || expo?.status === "completed" || end <= now)
    return "ended";
  if (expo?.timing === "ongoing" || start <= now) return "ongoing";
  if (deadline <= now || expo?.attendeeRegistrationOpen === false)
    return "closed";
  return "upcoming";
}

export function expoRegistrationState(timing, availability) {
  if (timing === "ended") return "ended";
  if (availability?.remainingSlots === 0) return "full";
  if (
    timing === "closed" ||
    timing === "ongoing" ||
    availability?.registrationOpen === false
  )
    return "closed";
  return availability?.registrationOpen ? "open" : null;
}
