import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  createReply,
  createTicket,
  getAllTickets,
  getMyTicketDetails,
  getMyTickets,
  getTicketDetails,
  getTicketReplies,
  ticketAction,
} from "../controllers/supportController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { participantLimit } from "../middleware/participantLimits.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import {
  assignmentBody,
  createTicketBody,
  emptyBody,
  emptyQuery,
  priorityBody,
  replyBody,
  replyListQuery,
  statusBody,
  ticketListQuery,
} from "../validators/supportValidator.js";

const router = Router();
const admin = authorize(roles.ADMIN);
const participant = authorize(roles.ATTENDEE, roles.EXHIBITOR);
const id = layoutId("ticketId");
const validate = [emptyQuery, validateRequest];
const noInput = [emptyQuery, emptyBody, validateRequest];

router.use(protect, requireClientOrigin);
router.post(
  "/tickets",
  participant,
  participantLimit(3_600_000, 5),
  emptyQuery,
  createTicketBody,
  validateRequest,
  createTicket,
);
router.get(
  "/tickets/my",
  participant,
  ticketListQuery(),
  validateRequest,
  getMyTickets,
);
router.get(
  "/tickets/my/:ticketId",
  participant,
  id,
  validate,
  getMyTicketDetails,
);
router.get(
  "/tickets",
  admin,
  ticketListQuery(true),
  validateRequest,
  getAllTickets,
);
router.get("/tickets/:ticketId", admin, id, validate, getTicketDetails);
router.get(
  "/tickets/:ticketId/replies",
  id,
  replyListQuery,
  validateRequest,
  getTicketReplies,
);
router.post(
  "/tickets/:ticketId/replies",
  participantLimit(60_000, 30),
  id,
  emptyQuery,
  replyBody,
  validateRequest,
  createReply,
);
router.patch(
  "/tickets/:ticketId/priority",
  admin,
  id,
  emptyQuery,
  priorityBody,
  validateRequest,
  ticketAction("priority"),
);
router.patch(
  "/tickets/:ticketId/assign",
  admin,
  id,
  emptyQuery,
  assignmentBody,
  validateRequest,
  ticketAction("assign"),
);
router.patch(
  "/tickets/:ticketId/status",
  admin,
  id,
  emptyQuery,
  statusBody,
  validateRequest,
  ticketAction("status"),
);
router.patch("/tickets/:ticketId/reopen", id, noInput, ticketAction("reopen"));
router.patch("/tickets/:ticketId/close", id, noInput, ticketAction("close"));

export default router;
