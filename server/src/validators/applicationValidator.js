import { body, checkExact, param, query } from "express-validator";
import { applicationStatus } from "../constants/applicationStatus.js";
import { pageFields } from "./exhibitorValidator.js";

const bodyOnly = { locations: ["body"] };
const queryOnly = { locations: ["query"] };
const text = (field, min) =>
  body(field)
    .isString()
    .bail()
    .trim()
    .custom((value) => value.length >= min && value.length <= 1000)
    .withMessage(`${field} must contain ${min} to 1000 characters`);

export const applicationId = param("id")
  .isMongoId()
  .withMessage("Enter a valid application ID");
export const submitApplicationValidator = checkExact(
  [
    body("expoId").isString().bail().isMongoId(),
    body("boothId").optional().isString().bail().isMongoId(),
    text("purpose", 2),
    text("requirements", 1).optional({ values: "null" }),
  ],
  bodyOnly,
);
export const rejectApplicationValidator = checkExact(
  [text("rejectionReason", 2)],
  bodyOnly,
);

function applicationFilters() {
  return [
    ...pageFields(),
    query("expoId").optional().isString().bail().isMongoId(),
    query("status")
      .optional()
      .isString()
      .bail()
      .isIn(Object.values(applicationStatus)),
  ];
}

export const myApplicationsValidator = checkExact(
  applicationFilters(),
  queryOnly,
);
export const adminApplicationsValidator = checkExact(
  [
    ...applicationFilters(),
    query("exhibitorId").optional().isString().bail().isMongoId(),
    query("search").optional().isString().bail().isLength({ max: 100 }),
    query("sort").optional().isString().bail().isIn(["newest", "oldest"]),
  ],
  queryOnly,
);
