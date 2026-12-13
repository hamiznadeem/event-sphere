import { checkExact, query } from "express-validator";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { validLocalDate } from "../utils/scheduleDates.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
} from "./floorPlanValidator.js";

export const mySessionBookingsValidator = listLayoutValidator(
  [
    queryId("expoId"),
    queryChoice("status", Object.values(eventRegistrationStatus)),
    queryChoice("timing", ["upcoming", "ongoing", "ended"]),
  ],
  ["newest", "oldest", "startTimeAsc", "startTimeDesc"],
);

export const adminSessionBookingsValidator = listLayoutValidator([
  queryChoice("status", Object.values(eventRegistrationStatus)),
]);

export const personalScheduleValidator = checkExact(
  [
    queryId("expoId"),
    query("date")
      .optional()
      .custom(validLocalDate)
      .withMessage("Use YYYY-MM-DD with a valid date"),
    queryChoice("timing", ["upcoming", "ongoing"]),
  ],
  { locations: ["query"] },
);
