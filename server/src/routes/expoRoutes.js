import { Router } from "express";
import { roles } from "../constants/roles.js";
import { getMyNeighbors } from "../controllers/conversationController.js";
import { emptyChatQuery } from "../validators/chatValidator.js";
import { getSessionAvailability } from "../controllers/sessionRegistrationController.js";
import {
  getExpoRegistrations,
  getMyExpoRegistration,
  getRegistrationAvailability,
  getRegistrationSummary,
  registerForExpo,
  checkInAttendee,
} from "../controllers/eventRegistrationController.js";
import {
  getExpoSchedule,
  getPublicSchedule,
  getPublicSession,
  getPublicSessions,
  getPublicSpeaker,
  getPublicSpeakers,
} from "../controllers/scheduleController.js";
import {
  getPublicBooth,
  getPublicBooths,
  getPublicFloorPlan,
  getPublicFloorPlans,
} from "../controllers/publicLayoutController.js";
import {
  getPublicExhibitor,
  getPublicExhibitors,
} from "../controllers/exhibitorDirectoryController.js";
import {
  checkBannerEditable,
  removeExpoBanner,
  uploadExpoBanner,
} from "../controllers/expoBannerController.js";
import {
  cancelExpo,
  completeExpo,
  createExpo,
  deleteExpo,
  expoNotFound,
  getExpoById,
  getExpos,
  getPublicExpoById,
  getPublicExpos,
  getPastExpos,
  publishExpo,
  unpublishExpo,
  updateExpo,
} from "../controllers/expoController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { uploadBannerImage } from "../middleware/uploadMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import Expo from "../models/Expo.js";
import { availableBoothListValidator } from "../validators/boothValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import {
  visitValidator,
  checkInValidator,
  emptyRegistrationQuery,
  expoRegistrationsValidator,
} from "../validators/eventRegistrationValidator.js";
import {
  adminScheduleValidator,
  publicScheduleValidator,
  publicSessionListValidator,
} from "../validators/sessionValidator.js";
import { publicSpeakerListValidator } from "../validators/speakerValidator.js";
import {
  directoryExpoId,
  exhibitorId,
  publicExhibitorsValidator,
} from "../validators/exhibitorValidator.js";
import {
  adminExpoListValidator,
  createExpoValidator,
  expoIdValidator,
  publicExpoListValidator,
  pastExpoListValidator,
  updateExpoValidator,
} from "../validators/expoValidator.js";

const router = Router();

async function requireExpoOwner(req, res, next) {
  const expo = await Expo.findById(req.params.id);
  if (!expo) return res.status(404).json(expoNotFound);
  if (!expo.createdBy.equals(req.user.id)) {
    return res.status(403).json({
      success: false,
      message: "Only the expo creator can make changes",
    });
  }
  req.expo = expo;
  return next();
}

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  return next();
});
router.get(
  "/public/past",
  pastExpoListValidator,
  validateRequest,
  getPastExpos,
);
router.get("/public", publicExpoListValidator, validateRequest, getPublicExpos);
router.get(
  "/public/:expoId/floorplans",
  directoryExpoId,
  validateRequest,
  getPublicFloorPlans,
);
router.get(
  "/public/:expoId/floorplans/:floorPlanId",
  directoryExpoId,
  layoutId("floorPlanId"),
  validateRequest,
  getPublicFloorPlan,
);
router.get(
  "/public/:expoId/booths",
  directoryExpoId,
  availableBoothListValidator,
  validateRequest,
  getPublicBooths,
);
router.get(
  "/public/:expoId/booths/:boothId",
  directoryExpoId,
  layoutId("boothId"),
  validateRequest,
  getPublicBooth,
);
router.get(
  "/public/:expoId/exhibitors",
  directoryExpoId,
  publicExhibitorsValidator,
  validateRequest,
  getPublicExhibitors,
);
router.get(
  "/public/:expoId/exhibitors/:exhibitorId",
  directoryExpoId,
  exhibitorId,
  validateRequest,
  getPublicExhibitor,
);
router.get(
  "/public/:expoId/schedule",
  directoryExpoId,
  publicScheduleValidator,
  validateRequest,
  getPublicSchedule,
);
router.get(
  "/public/:expoId/speakers",
  directoryExpoId,
  publicSpeakerListValidator,
  validateRequest,
  getPublicSpeakers,
);
router.get(
  "/public/:expoId/speakers/:speakerId",
  directoryExpoId,
  layoutId("speakerId"),
  validateRequest,
  getPublicSpeaker,
);
router.get(
  "/public/:expoId/sessions",
  directoryExpoId,
  publicSessionListValidator,
  validateRequest,
  getPublicSessions,
);
router.get(
  "/public/:expoId/sessions/:sessionId",
  directoryExpoId,
  layoutId("sessionId"),
  validateRequest,
  getPublicSession,
);
router.get(
  "/public/:expoId/registration-availability",
  directoryExpoId,
  emptyRegistrationQuery,
  validateRequest,
  getRegistrationAvailability,
);
router.get(
  "/public/:expoId/sessions/:sessionId/registration-availability",
  directoryExpoId,
  layoutId("sessionId"),
  emptyRegistrationQuery,
  validateRequest,
  getSessionAvailability,
);
router.get("/public/:id", expoIdValidator, validateRequest, getPublicExpoById);

const attendee = [protect, authorize(roles.ATTENDEE), requireClientOrigin];
router.post(
  "/:expoId/register",
  attendee,
  directoryExpoId,
  visitValidator,
  emptyRegistrationQuery,
  validateRequest,
  registerForExpo,
);
router.get(
  "/:expoId/my-registration",
  attendee,
  directoryExpoId,
  emptyRegistrationQuery,
  validateRequest,
  getMyExpoRegistration,
);

router.get(
  "/:expoId/my-neighbors",
  protect,
  authorize(roles.EXHIBITOR),
  directoryExpoId,
  emptyChatQuery,
  validateRequest,
  getMyNeighbors,
);
router.use(protect, authorize(roles.ADMIN), requireClientOrigin);
router.post(
  "/:expoId/check-in",
  directoryExpoId,
  checkInValidator,
  emptyRegistrationQuery,
  validateRequest,
  checkInAttendee,
);
router.post("/", createExpoValidator, validateRequest, createExpo);
router.get("/", adminExpoListValidator, validateRequest, getExpos);
router.get(
  "/:expoId/registrations",
  directoryExpoId,
  expoRegistrationsValidator,
  validateRequest,
  getExpoRegistrations,
);
router.get(
  "/:expoId/registration-summary",
  directoryExpoId,
  emptyRegistrationQuery,
  validateRequest,
  getRegistrationSummary,
);
router.get(
  "/:expoId/schedule",
  directoryExpoId,
  adminScheduleValidator,
  validateRequest,
  getExpoSchedule,
);
router.get("/:id", expoIdValidator, validateRequest, getExpoById);
router.patch(
  "/:id",
  expoIdValidator,
  updateExpoValidator,
  validateRequest,
  requireExpoOwner,
  updateExpo,
);

const ownExpo = [expoIdValidator, validateRequest, requireExpoOwner];
router.delete("/:id", ownExpo, deleteExpo);
router.patch(
  "/:id/banner",
  ownExpo,
  checkBannerEditable,
  uploadBannerImage,
  uploadExpoBanner,
);
router.delete("/:id/banner", ownExpo, checkBannerEditable, removeExpoBanner);
router.patch("/:id/publish", ownExpo, publishExpo);
router.patch("/:id/unpublish", ownExpo, unpublishExpo);
router.patch("/:id/cancel", ownExpo, cancelExpo);
router.patch("/:id/complete", ownExpo, completeExpo);

export default router;
