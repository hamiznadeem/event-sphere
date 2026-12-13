export function isTimeZone(value) {
  if (typeof value !== "string" || !/^[a-z][a-z0-9_+/-]*$/i.test(value))
    return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function sessionTiming(session, now = new Date()) {
  if (now < session.startTime) return "upcoming";
  if (now < session.endTime) return "ongoing";
  return "ended";
}

export function sessionOverlap(start, end) {
  return { startTime: { $lt: end }, endTime: { $gt: start } };
}

export function validLocalDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function dateFormatter(timezone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function calendarDate(formatter, timestamp) {
  const parts = Object.fromEntries(
    formatter.formatToParts(timestamp).map(({ type, value }) => [type, value]),
  );
  return parts.year.padStart(4, "0") + "-" + parts.month + "-" + parts.day;
}

export function localDayRange(date, timezone) {
  const midnight = Date.parse(date + "T00:00:00.000Z");
  const day = 86_400_000;
  const formatter = dateFormatter(timezone);

  function firstInstantOf(target) {
    // Search for the first UTC instant with this local date. This handles shorter
    // or longer days at daylight saving changes without assuming a fixed offset.
    let lower = target - day - day / 2;
    let upper = target + day + day / 2;
    const targetDate = new Date(target).toISOString().split("T")[0];
    while (lower < upper) {
      const middle = Math.floor((lower + upper) / 2);
      if (calendarDate(formatter, middle) < targetDate) lower = middle + 1;
      else upper = middle;
    }
    return new Date(lower);
  }

  return {
    start: firstInstantOf(midnight),
    end: firstInstantOf(midnight + day),
  };
}

export function groupSessionsByDate(sessions, timezone) {
  const formatter = dateFormatter(timezone);
  const dates = new Map();
  for (const session of sessions) {
    const date = calendarDate(formatter, session.startTime);
    if (!dates.has(date)) dates.set(date, []);
    dates.get(date).push(session);
  }
  return [...dates]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([date, sessions]) => ({ date, sessions }));
}
