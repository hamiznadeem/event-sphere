import { body, checkExact } from "express-validator";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import {
  maxRegistrationReasonLength,
  visitPurposes,
  visitPhonePattern,
} from "../models/EventRegistration.js";
import {
  listLayoutValidator,
  queryChoice,
  textField,
} from "./floorPlanValidator.js";

export const emptyRegistrationBody = checkExact([], { locations: ["body"] });
export const emptyRegistrationQuery = checkExact([], { locations: ["query"] });
export const ownCancellationValidator = checkExact(
  [textField("reason", 2, maxRegistrationReasonLength, true)],
  { locations: ["body"] },
);
export const adminCancellationValidator = checkExact(
  [textField("reason", 2, maxRegistrationReasonLength)],
  { locations: ["body"] },
);

const statusFilter = () =>
  queryChoice("status", Object.values(eventRegistrationStatus));
export const myEventRegistrationsValidator = listLayoutValidator([
  statusFilter(),
  queryChoice("timing", ["upcoming", "ongoing", "ended"]),
]);
export const expoRegistrationsValidator = listLayoutValidator([
  statusFilter(),
  queryChoice("checkedIn", ["true", "false"]),
]);

export const visitValidator = checkExact(
  [
    body("phone")
      .isString()
      .bail()
      .trim()
      .matches(visitPhonePattern)
      .withMessage("Enter 7 to 15 digits, with an optional leading +."),
    textField("organization", 0, 120, true),
    textField("jobTitle", 0, 100, true),
    body("purpose")
      .isString()
      .bail()
      .isIn(visitPurposes)
      .withMessage("Choose a purpose of visit."),
    body("acceptTerms")
      .custom((value) => value === true)
      .withMessage("Accept the registration terms and privacy policy."),
  ],
  { locations: ["body"] },
);

export const checkInValidator = checkExact(
  [
    body("registrationNumber")
      .isString()
      .bail()
      .trim()
      .matches(/^ES-[a-f0-9]{24}-[a-f0-9]{16}$/i)
      .withMessage("Enter a valid EventSphere pass number."),
  ],
  { locations: ["body"] },
);
