export function localDate(value, timezone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date(value))
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export const formatDate = (value, timezone = "UTC") =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
export const formatTime = (value, timezone = "UTC") =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
export function sessionRange(session, timezone) {
  const overnight =
    localDate(session.startTime, timezone) !==
    localDate(session.endTime, timezone);
  return `${formatTime(session.startTime, timezone)} – ${formatTime(session.endTime, timezone)}${overnight ? " (next day)" : ""}`;
}
