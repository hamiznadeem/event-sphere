import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  createFeedback,
  getAllFeedback,
  getFeedbackDetails,
  getFeedbackEligibility,
  getFeedbackSummary,
  getMyFeedback,
  getMyFeedbackDetails,
  hideFeedback,
  restoreFeedback,
  updateFeedback,
  withdrawFeedback,
} from "../controllers/feedbackController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { participantLimit } from "../middleware/participantLimits.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  createFeedbackBody,
  feedbackListQuery,
  feedbackTargetQuery,
  moderationBody,
  updateFeedbackBody,
} from "../validators/feedbackValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import { emptyBody, emptyQuery } from "../validators/supportValidator.js";

const router = Router();
const participant = authorize(roles.ATTENDEE, roles.EXHIBITOR);
const admin = authorize(roles.ADMIN);
const id = layoutId("feedbackId");
const validate = [emptyQuery, validateRequest];
const noInput = [emptyQuery, emptyBody, validateRequest];

router.use(protect, requireClientOrigin);
router.get(
  "/eligibility",
  participant,
  feedbackTargetQuery,
  validateRequest,
  getFeedbackEligibility,
);
router.get(
  "/summary",
  feedbackTargetQuery,
  validateRequest,
  getFeedbackSummary,
);
router.get(
  "/my",
  participant,
  feedbackListQuery(),
  validateRequest,
  getMyFeedback,
);
router.get("/my/:feedbackId", participant, id, validate, getMyFeedbackDetails);
router.patch(
  "/my/:feedbackId",
  participant,
  participantLimit(3_600_000, 20),
  id,
  emptyQuery,
  updateFeedbackBody,
  validateRequest,
  updateFeedback,
);
router.patch(
  "/my/:feedbackId/withdraw",
  participant,
  id,
  noInput,
  withdrawFeedback,
);
router.post(
  "/",
  participant,
  participantLimit(3_600_000, 10),
  emptyQuery,
  createFeedbackBody,
  validateRequest,
  createFeedback,
);
router.get(
  "/",
  admin,
  feedbackListQuery(true),
  validateRequest,
  getAllFeedback,
);
router.get("/:feedbackId", admin, id, validate, getFeedbackDetails);
router.patch(
  "/:feedbackId/hide",
  admin,
  id,
  emptyQuery,
  moderationBody,
  validateRequest,
  hideFeedback,
);
router.patch("/:feedbackId/restore", admin, id, noInput, restoreFeedback);

export default router;
