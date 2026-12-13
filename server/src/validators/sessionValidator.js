import { body, checkExact, query } from "express-validator";
import {
  maxSpeakersPerSession,
  sessionStatus,
  sessionTypes,
} from "../constants/sessionStatus.js";
import { maxSessionCapacity, sessionTextLimits } from "../models/Session.js";
import { validLocalDate } from "../utils/scheduleDates.js";
import { dateField } from "./expoValidator.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
  textField,
} from "./floorPlanValidator.js";

export const sessionFields = [
  ...Object.keys(sessionTextLimits),
  "sessionType",
  "floorPlanId",
  "startTime",
  "endTime",
  "capacity",
  "registrationRequired",
];

export const sessionSorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  startTimeAsc: { startTime: 1, _id: 1 },
  startTimeDesc: { startTime: -1, _id: -1 },
};

function speakerIds(optional = false) {
  const field = body("speakerIds");
  if (optional) field.optional();
  return field
    .isArray({ max: maxSpeakersPerSession })
    .bail()
    .custom((items) => {
      if (
        !items.every(
          (item) => typeof item === "string" && /^[a-f\d]{24}$/i.test(item),
        )
      )
        return false;
      return new Set(items.map((id) => id.toLowerCase())).size === items.length;
    })
    .withMessage("Provide up to 10 distinct speaker IDs");
}

function sessionBody(partial) {
  const fields = [
    ...Object.entries(sessionTextLimits).map(([name, [min, max]]) =>
      body(name)
        .isString()
        .bail()
        .trim()
        .custom((value) => value.length >= min && value.length <= max)
        .withMessage(
          name + " must contain " + min + " to " + max + " characters",
        ),
    ),
    body("sessionType").isString().bail().isIn(sessionTypes),
    dateField(body("startTime")),
    dateField(body("endTime")),
    body("capacity")
      .custom(
        (value) =>
          Number.isInteger(value) && value >= 1 && value <= maxSessionCapacity,
      )
      .withMessage("Capacity must be a whole number between 1 and 100000"),
  ];
  if (partial) fields.forEach((field) => field.optional());
  return [
    ...fields,
    body("floorPlanId")
      .optional({ values: "null" })
      .isString()
      .bail()
      .isMongoId(),
    body("registrationRequired")
      .optional()
      .custom((value) => typeof value === "boolean")
      .withMessage("registrationRequired must be a boolean"),
  ];
}

export const createSessionValidator = checkExact(
  [
    body("expoId").isString().bail().isMongoId(),
    speakerIds(true),
    ...sessionBody(false),
  ],
  { locations: ["body"] },
);

export const updateSessionValidator = checkExact(sessionBody(true), {
  locations: ["body"],
});
export const emptySessionBody = checkExact([], { locations: ["body"] });
export const assignSpeakersValidator = checkExact([speakerIds()], {
  locations: ["body"],
});
export const cancelSessionValidator = checkExact(
  [textField("cancellationReason", 2, 1000)],
  { locations: ["body"] },
);

const statusFilter = () => queryChoice("status", Object.values(sessionStatus));
const typeFilter = () => queryChoice("sessionType", sessionTypes);
const localDate = () =>
  query("date")
    .optional()
    .custom(validLocalDate)
    .withMessage("Use a valid date in YYYY-MM-DD format");

export const adminSessionListValidator = listLayoutValidator(
  [
    queryId("expoId"),
    queryId("speakerId"),
    queryId("floorPlanId"),
    typeFilter(),
    statusFilter(),
    dateField(query("fromDate")).optional(),
    dateField(query("toDate"))
      .optional()
      .bail()
      .custom((value, { req }) => {
        const from = Date.parse(req.query.fromDate);
        return !Number.isFinite(from) || from <= Date.parse(value);
      })
      .withMessage("toDate must be on or after fromDate"),
  ],
  Object.keys(sessionSorts),
);

export const publicSessionListValidator = listLayoutValidator(
  [
    queryId("speakerId"),
    typeFilter(),
    localDate(),
    queryChoice("timing", ["upcoming", "ongoing"]),
  ],
  Object.keys(sessionSorts),
);

export const adminScheduleValidator = checkExact(
  [queryId("speakerId"), typeFilter(), statusFilter(), localDate()],
  { locations: ["query"] },
);

export const publicScheduleValidator = checkExact(
  [
    queryId("speakerId"),
    typeFilter(),
    localDate(),
    queryChoice("timing", ["upcoming", "ongoing", "ended"]),
  ],
  { locations: ["query"] },
);
