import { body, checkExact, query } from "express-validator";
import { feedbackStatus, feedbackTypes } from "../constants/feedbackSupport.js";
import { calendarDateFilters } from "./analyticsValidator.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
  textField,
} from "./floorPlanValidator.js";

function target(location) {
  const field = location === "body" ? body : query;
  return [
    field("feedbackType")
      .isString()
      .bail()
      .isIn(feedbackTypes)
      .bail()
      .custom((type, { req }) => {
        const { sessionId, exhibitorId } = req[location];
        const valid =
          (type === "session") === (sessionId !== undefined) &&
          (type === "exhibitor") === (exhibitorId !== undefined);
        if (!valid)
          throw new Error(
            "Provide only the target ID required for this feedback type",
          );
        return true;
      }),
    field("expoId").isString().bail().isMongoId(),
    field("sessionId").optional().isString().bail().isMongoId(),
    field("exhibitorId").optional().isString().bail().isMongoId(),
  ];
}

function rating(optional = false) {
  const field = body("rating");
  if (optional) field.optional();
  return field
    .custom((value) => Number.isInteger(value) && value >= 1 && value <= 5)
    .withMessage("Rating must be a whole number between 1 and 5");
}

export const createFeedbackBody = checkExact(
  [...target("body"), rating(), textField("comment", 0, 2000, true)],
  { locations: ["body"] },
);
export const updateFeedbackBody = checkExact(
  [rating(true), textField("comment", 0, 2000, true)],
  { locations: ["body"] },
);
export const moderationBody = checkExact([textField("reason", 2, 500)], {
  locations: ["body"],
});
export const feedbackTargetQuery = checkExact(target("query"), {
  locations: ["query"],
});

export function feedbackListQuery(admin = false) {
  return listLayoutValidator([
    queryId("expoId"),
    queryChoice("feedbackType", feedbackTypes),
    queryChoice("status", Object.values(feedbackStatus)),
    query("rating").optional().isString().bail().isInt({ min: 1, max: 5 }),
    ...(admin ? calendarDateFilters() : []),
  ]);
}
