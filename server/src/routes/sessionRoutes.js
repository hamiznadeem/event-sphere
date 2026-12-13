import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  createSessionRegistration,
  getAdminSessionRegistrations,
  getMySessionRegistrationStatus,
  getSessionRegistrationSummary,
} from "../controllers/sessionRegistrationController.js";
import {
  assignSpeakers,
  cancelSession,
  completeSession,
  createSession,
  deleteSession,
  getSession,
  getSessions,
  publishSession,
  unpublishSession,
  updateSession,
} from "../controllers/sessionController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import {
  emptyRegistrationBody,
  emptyRegistrationQuery,
} from "../validators/eventRegistrationValidator.js";
import { adminSessionBookingsValidator } from "../validators/sessionRegistrationValidator.js";
import {
  adminSessionListValidator,
  assignSpeakersValidator,
  cancelSessionValidator,
  createSessionValidator,
  emptySessionBody,
  updateSessionValidator,
} from "../validators/sessionValidator.js";

const router = Router();
const id = layoutId("id");
const validId = [id, validateRequest];
const action = [id, emptySessionBody, validateRequest];
const sessionId = layoutId("sessionId");
const attendee = [protect, authorize(roles.ATTENDEE), requireClientOrigin];
router.post(
  "/:sessionId/register",
  attendee,
  sessionId,
  emptyRegistrationBody,
  emptyRegistrationQuery,
  validateRequest,
  createSessionRegistration,
);
router.get(
  "/:sessionId/my-registration",
  attendee,
  sessionId,
  emptyRegistrationQuery,
  validateRequest,
  getMySessionRegistrationStatus,
);
router.use(protect, authorize(roles.ADMIN), requireClientOrigin);
router.post("/", createSessionValidator, validateRequest, createSession);
router.get("/", adminSessionListValidator, validateRequest, getSessions);
router.get(
  "/:sessionId/registrations",
  sessionId,
  adminSessionBookingsValidator,
  validateRequest,
  getAdminSessionRegistrations,
);
router.get(
  "/:sessionId/registration-summary",
  sessionId,
  emptyRegistrationQuery,
  validateRequest,
  getSessionRegistrationSummary,
);
router.get("/:id", validId, getSession);
router.patch(
  "/:id",
  id,
  updateSessionValidator,
  validateRequest,
  updateSession,
);
router.delete("/:id", action, deleteSession);
router.patch(
  "/:id/speakers",
  id,
  assignSpeakersValidator,
  validateRequest,
  assignSpeakers,
);
router.patch("/:id/publish", action, publishSession);
router.patch("/:id/unpublish", action, unpublishSession);
router.patch(
  "/:id/cancel",
  id,
  cancelSessionValidator,
  validateRequest,
  cancelSession,
);
router.patch("/:id/complete", action, completeSession);

export default router;
