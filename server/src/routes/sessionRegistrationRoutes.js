import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  cancelAdminSessionRegistration,
  cancelMySessionRegistration,
  getAdminSessionRegistration,
  getMySessionRegistration,
  getMySessionRegistrations,
} from "../controllers/sessionRegistrationController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  adminCancellationValidator,
  emptyRegistrationQuery,
  ownCancellationValidator,
} from "../validators/eventRegistrationValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import { mySessionBookingsValidator } from "../validators/sessionRegistrationValidator.js";

const router = Router();
const attendee = authorize(roles.ATTENDEE);
const id = layoutId("registrationId");
router.use(protect, requireClientOrigin);
router.get(
  "/my",
  attendee,
  mySessionBookingsValidator,
  validateRequest,
  getMySessionRegistrations,
);
router.get(
  "/my/:registrationId",
  attendee,
  id,
  emptyRegistrationQuery,
  validateRequest,
  getMySessionRegistration,
);
router.patch(
  "/my/:registrationId/cancel",
  attendee,
  id,
  ownCancellationValidator,
  emptyRegistrationQuery,
  validateRequest,
  cancelMySessionRegistration,
);
router.use(authorize(roles.ADMIN));
router.get(
  "/:registrationId",
  id,
  emptyRegistrationQuery,
  validateRequest,
  getAdminSessionRegistration,
);
router.patch(
  "/:registrationId/cancel",
  id,
  adminCancellationValidator,
  emptyRegistrationQuery,
  validateRequest,
  cancelAdminSessionRegistration,
);

export default router;
