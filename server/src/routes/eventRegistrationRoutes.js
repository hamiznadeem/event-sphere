import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  cancelMyRegistration,
  cancelRegistrationAsAdmin,
  getEventRegistration,
  getMyEventRegistration,
  getMyEventRegistrations,
} from "../controllers/eventRegistrationController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  adminCancellationValidator,
  emptyRegistrationQuery,
  myEventRegistrationsValidator,
  ownCancellationValidator,
} from "../validators/eventRegistrationValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";

const router = Router();
const attendee = authorize(roles.ATTENDEE);
const id = layoutId("registrationId");
router.use(protect, requireClientOrigin);
router.get(
  "/my",
  attendee,
  myEventRegistrationsValidator,
  validateRequest,
  getMyEventRegistrations,
);
router.get(
  "/my/:registrationId",
  attendee,
  id,
  emptyRegistrationQuery,
  validateRequest,
  getMyEventRegistration,
);
router.patch(
  "/my/:registrationId/cancel",
  attendee,
  id,
  ownCancellationValidator,
  emptyRegistrationQuery,
  validateRequest,
  cancelMyRegistration,
);
router.use(authorize(roles.ADMIN));
router.get(
  "/:registrationId",
  id,
  emptyRegistrationQuery,
  validateRequest,
  getEventRegistration,
);
router.patch(
  "/:registrationId/cancel",
  id,
  adminCancellationValidator,
  emptyRegistrationQuery,
  validateRequest,
  cancelRegistrationAsAdmin,
);

export default router;
