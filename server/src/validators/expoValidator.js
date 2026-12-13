import { body, checkExact, param, query } from "express-validator";
import { expoStatus } from "../constants/expoStatus.js";
import { expoTextLimits } from "../models/Expo.js";
import { isTimeZone } from "../utils/scheduleDates.js";

export const expoSorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  startDateAsc: { startDate: 1, _id: 1 },
  startDateDesc: { startDate: -1, _id: -1 },
};

const dateWithOffset =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export function dateField(field) {
  const message = "Use an ISO 8601 date and time with Z or a UTC offset";
  return field
    .isString()
    .withMessage(message)
    .bail()
    .matches(dateWithOffset)
    .withMessage(message)
    .bail()
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage(message)
    .bail()
    .custom((value) => Number.isFinite(Date.parse(value)))
    .withMessage(message);
}

function expoBodyFields(partial = false) {
  const fields = Object.entries(expoTextLimits).map(([field, [min, max]]) =>
    body(field)
      .isString()
      .withMessage(`${field} must be text`)
      .bail()
      .trim()
      .custom((value) => value.length >= min && value.length <= max)
      .withMessage(`${field} must contain ${min} to ${max} characters`),
  );
  fields.push(dateField(body("startDate")), dateField(body("endDate")));
  if (partial) fields.forEach((field) => field.optional());
  fields.push(
    dateField(body("registrationDeadline")).optional({ values: "null" }),
    body("attendeeCapacity")
      .optional({ values: "null" })
      .custom((value) => Number.isSafeInteger(value) && value > 0)
      .withMessage("attendeeCapacity must be a positive whole number or null"),
    body("attendeeRegistrationOpen")
      .optional()
      .custom((value) => typeof value === "boolean")
      .withMessage("attendeeRegistrationOpen must be a JSON boolean"),
    body("timezone")
      .optional()
      .isString()
      .bail()
      .trim()
      .isLength({ max: 100 })
      .bail()
      .custom(isTimeZone)
      .withMessage("Use a valid IANA timezone such as Asia/Karachi"),
  );
  return fields;
}

export const createExpoValidator = checkExact(expoBodyFields(), {
  locations: ["body"],
});

export const updateExpoValidator = checkExact(expoBodyFields(true), {
  locations: ["body"],
});

export const expoIdValidator = param("id")
  .isMongoId()
  .withMessage("Enter a valid expo ID");

function listFields() {
  return [
    query("page")
      .optional()
      .isString()
      .bail()
      .isInt({ min: 1, max: Math.floor(Number.MAX_SAFE_INTEGER / 100) }),
    query("limit").optional().isString().bail().isInt({ min: 1, max: 100 }),
    query("search").optional().isString().bail().isLength({ max: 100 }),
    query("city").optional().isString().bail().isLength({ max: 100 }),
    query("sort").optional().isString().bail().isIn(Object.keys(expoSorts)),
    dateField(query("fromDate")).optional(),
    dateField(query("toDate"))
      .optional()
      .bail()
      .custom((value, { req }) => {
        const from = Date.parse(req.query.fromDate);
        return !Number.isFinite(from) || from <= Date.parse(value);
      })
      .withMessage("toDate must be on or after fromDate"),
  ];
}

export const adminExpoListValidator = checkExact(
  [
    ...listFields(),
    query("status")
      .optional()
      .isString()
      .bail()
      .isIn(Object.values(expoStatus)),
  ],
  { locations: ["query"] },
);

export const publicExpoListValidator = checkExact(
  [
    ...listFields(),
    query("timing").optional().isString().bail().isIn(["upcoming", "ongoing"]),
  ],
  { locations: ["query"] },
);

export const pastExpoListValidator = checkExact(
  [
    query("page")
      .optional()
      .isString()
      .bail()
      .isInt({ min: 1, max: Math.floor(Number.MAX_SAFE_INTEGER / 6) }),
  ],
  { locations: ["query"] },
);
