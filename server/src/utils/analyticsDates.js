import { localDayRange } from "./scheduleDates.js";

const day = 86_400_000;

function moveDate(date, days) {
  return new Date(Date.parse(date + "T00:00:00Z") + days * day)
    .toISOString()
    .slice(0, 10);
}

function localDate(date, timezone) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return parts.year + "-" + parts.month + "-" + parts.day;
}

export function reportWindow(query, timezone = "UTC", now = new Date()) {
  const toDate = query.toDate ?? localDate(now, timezone);
  const fromDate = query.fromDate ?? moveDate(toDate, -29);
  return {
    fromDate,
    toDate,
    timezone,
    groupBy: "day",
    startsAt: localDayRange(fromDate, timezone).start,
    endsBefore: localDayRange(toDate, timezone).end,
  };
}

export function withinPeriod(period) {
  return { $gte: period.startsAt, $lt: period.endsBefore };
}
