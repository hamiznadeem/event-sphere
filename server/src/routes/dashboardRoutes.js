import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  getAdminDashboard,
  getAttendeeDashboard,
  getExhibitorDashboard,
} from "../controllers/dashboardController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  analyticsQuery,
  emptyAnalyticsQuery,
} from "../validators/analyticsValidator.js";

const router = Router();
router.use(protect);
router.get(
  "/admin",
  authorize(roles.ADMIN),
  analyticsQuery(),
  validateRequest,
  getAdminDashboard,
);
router.get(
  "/exhibitor",
  authorize(roles.EXHIBITOR),
  analyticsQuery(),
  validateRequest,
  getExhibitorDashboard,
);
router.get(
  "/attendee",
  authorize(roles.ATTENDEE),
  emptyAnalyticsQuery,
  validateRequest,
  getAttendeeDashboard,
);
export default router;
