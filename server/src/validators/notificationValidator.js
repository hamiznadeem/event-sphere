import { body, checkExact } from "express-validator";
import {
  notificationDefaults,
  notificationTypes,
} from "../constants/notificationTypes.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
} from "./floorPlanValidator.js";

export const notificationListValidator = listLayoutValidator([
  queryChoice("type", Object.values(notificationTypes)),
  queryChoice("isRead", ["true", "false"]),
  queryId("expoId"),
]);
export const emptyNotificationQuery = checkExact([], { locations: ["query"] });
export const emptyNotificationBody = checkExact([], { locations: ["body"] });
export const notificationPreferencesValidator = checkExact(
  Object.keys(notificationDefaults).map((key) =>
    body(key)
      .optional()
      .custom((value) => typeof value === "boolean")
      .withMessage("Use a Boolean value"),
  ),
  { locations: ["body"] },
);
