import { body, checkExact } from "express-validator";
import { attendeeTextLimits, validInterests } from "../models/Attendee.js";

export const attendeeFields = [...Object.keys(attendeeTextLimits), "interests"];

export const attendeeProfileValidator = checkExact(
  [
    ...Object.entries(attendeeTextLimits).map(([name, max]) =>
      body(name)
        .optional({ values: "null" })
        .isString()
        .bail()
        .trim()
        .custom((value) => value.length <= max)
        .withMessage(name + " must contain at most " + max + " characters"),
    ),
    body("interests")
      .optional()
      .custom(validInterests)
      .withMessage(
        "Provide up to 10 distinct interests of 1 to 50 characters each",
      ),
  ],
  { locations: ["body"] },
);
