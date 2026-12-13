import { body, checkExact } from "express-validator";
import {
  ticketCategories,
  ticketPriorities,
  ticketStatus,
} from "../constants/feedbackSupport.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
  textField,
} from "./floorPlanValidator.js";

export const emptyQuery = checkExact([], { locations: ["query"] });
export const emptyBody = checkExact([], { locations: ["body"] });

export const createTicketBody = checkExact(
  [
    body("expoId").optional().isString().bail().isMongoId(),
    body("category").isString().bail().isIn(ticketCategories),
    textField("subject", 5, 150),
    textField("description", 10, 3000),
  ],
  { locations: ["body"] },
);

export const replyBody = checkExact([textField("message", 1, 3000)], {
  locations: ["body"],
});
export const priorityBody = checkExact(
  [body("priority").isString().bail().isIn(ticketPriorities)],
  { locations: ["body"] },
);
export const assignmentBody = checkExact(
  [body("adminId").isString().bail().isMongoId()],
  { locations: ["body"] },
);
export const statusBody = checkExact(
  [
    body("status")
      .isString()
      .bail()
      .isIn([ticketStatus.IN_PROGRESS, ticketStatus.RESOLVED]),
    textField("resolutionNote", 2, 3000, true),
  ],
  { locations: ["body"] },
);

export function ticketListQuery(admin = false) {
  return listLayoutValidator([
    queryId("expoId"),
    queryChoice("category", ticketCategories),
    queryChoice("status", Object.values(ticketStatus)),
    queryChoice("priority", ticketPriorities),
    ...(admin ? [queryId("assignedTo")] : []),
  ]);
}
export const replyListQuery = listLayoutValidator();
