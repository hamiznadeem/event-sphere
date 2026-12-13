import { body, checkExact, query } from "express-validator";
import { analyticsEventType } from "../models/AnalyticsEvent.js";
import { validLocalDate } from "../utils/scheduleDates.js";
import { queryChoice } from "./floorPlanValidator.js";

export const reportTypes = [
  "overview",
  "attendees",
  "exhibitors",
  "booths",
  "sessions",
  "engagement",
  "booth-traffic",
];

const dateField = (name) =>
  query(name)
    .optional()
    .custom(
      (value) =>
        validLocalDate(value) && value >= "1900-01-01" && value <= "9998-12-31",
    )
    .withMessage("Provide a valid date in YYYY-MM-DD format");

const periodOrder = query("toDate").custom((_, { req }) => {
  const { fromDate, toDate } = req.query;
  if (fromDate === undefined && toDate === undefined) return true;
  if (!validLocalDate(fromDate) || !validLocalDate(toDate))
    throw new Error("Provide both fromDate and toDate");
  const days = (Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000;
  if (days < 0 || days >= 366)
    throw new Error(
      "Choose a date range of up to 366 days in chronological order",
    );
  return true;
});

export function calendarDateFilters() {
  return [dateField("fromDate"), dateField("toDate"), periodOrder];
}

export function analyticsQuery(extra = []) {
  return checkExact(
    [...calendarDateFilters(), queryChoice("groupBy", ["day"]), ...extra],
    { locations: ["query"] },
  );
}

const limit = () =>
  query("limit").optional().isString().bail().isInt({ min: 1, max: 50 });
const sorting = () =>
  queryChoice("sort", ["registered", "bookmarked", "utilization", "start"]);
export const sessionAnalyticsQuery = analyticsQuery([limit(), sorting()]);
export const exportQuery = analyticsQuery([
  query("reportType").isString().bail().isIn(reportTypes),
  limit(),
  sorting(),
]);
export const trafficQuery = analyticsQuery([limit()]);
export const emptyAnalyticsQuery = checkExact([], { locations: ["query"] });

export const trackEventBody = checkExact(
  [
    body("eventType").isString().bail().isIn([analyticsEventType]),
    body("expoId").isString().bail().isMongoId(),
    body("boothId").isString().bail().isMongoId(),
  ],
  { locations: ["body"] },
);

export const analyticsConsentBody = checkExact(
  [
    body("allowed")
      .custom((value) => typeof value === "boolean")
      .withMessage("Use a Boolean value"),
  ],
  { locations: ["body"] },
);
