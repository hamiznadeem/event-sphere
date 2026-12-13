import { Router } from "express";
import { roles } from "../constants/roles.js";
import { getMySchedule } from "../controllers/sessionRegistrationController.js";
import {
  createAttendeeProfile,
  getAttendeeProfile,
  updateAttendeeProfile,
} from "../controllers/attendeeController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import { attendeeProfileValidator } from "../validators/attendeeValidator.js";
import { personalScheduleValidator } from "../validators/sessionRegistrationValidator.js";

const router = Router();
router.use(protect, authorize(roles.ATTENDEE), requireClientOrigin);
router.post(
  "/profile",
  attendeeProfileValidator,
  validateRequest,
  createAttendeeProfile,
);
router.get("/profile", getAttendeeProfile);
router.get(
  "/my-schedule",
  personalScheduleValidator,
  validateRequest,
  getMySchedule,
);
router.patch(
  "/profile",
  attendeeProfileValidator,
  validateRequest,
  updateAttendeeProfile,
);

export default router;
