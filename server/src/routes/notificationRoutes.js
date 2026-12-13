import { Router } from "express";
import {
  dismissNotification,
  getNotification,
  getNotificationCount,
  getPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updatePreferences,
} from "../controllers/notificationController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import {
  emptyNotificationBody,
  emptyNotificationQuery,
  notificationListValidator,
  notificationPreferencesValidator,
} from "../validators/notificationValidator.js";

const router = Router();
const id = layoutId("notificationId");
const readQuery = [emptyNotificationQuery, validateRequest];
const emptyWrite = [
  emptyNotificationQuery,
  emptyNotificationBody,
  validateRequest,
];

router.use(protect, requireClientOrigin);
router.get(
  "/my",
  notificationListValidator,
  validateRequest,
  listNotifications,
);
router.get("/unread-count", readQuery, getNotificationCount);
router.get("/preferences", readQuery, getPreferences);
router.patch(
  "/preferences",
  emptyNotificationQuery,
  notificationPreferencesValidator,
  validateRequest,
  updatePreferences,
);
router.patch("/read-all", emptyWrite, markAllNotificationsRead);
router.get("/:notificationId", id, readQuery, getNotification);
router.patch("/:notificationId/read", id, emptyWrite, markNotificationRead);
router.delete("/:notificationId", id, emptyWrite, dismissNotification);

export default router;
