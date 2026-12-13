import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { roles } from "../constants/roles.js";
import {
  exportExpoReport,
  getAnalyticsConsent,
  getExpoAnalytics,
  getOwnExpoAnalytics,
  trackAnalyticsEvent,
  updateAnalyticsConsent,
} from "../controllers/analyticsController.js";
import {
  getExpoFeedbackAnalytics,
  getSupportAnalytics,
} from "../controllers/feedbackSupportAnalyticsController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  analyticsConsentBody,
  analyticsQuery,
  emptyAnalyticsQuery,
  exportQuery,
  reportTypes,
  sessionAnalyticsQuery,
  trackEventBody,
  trafficQuery,
} from "../validators/analyticsValidator.js";
import { layoutId, queryId } from "../validators/floorPlanValidator.js";

const router = Router();
const id = layoutId("expoId");
const admin = authorize(roles.ADMIN);
const attendee = authorize(roles.ATTENDEE);
const viewLimit = rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many analytics events. Try again later.",
  },
});

router.use(protect, requireClientOrigin);
router.get(
  "/support",
  admin,
  analyticsQuery([queryId("expoId")]),
  validateRequest,
  getSupportAnalytics,
);
router.get(
  "/expos/:expoId/feedback",
  admin,
  id,
  analyticsQuery(),
  validateRequest,
  getExpoFeedbackAnalytics,
);
router.get(
  "/consent",
  attendee,
  emptyAnalyticsQuery,
  validateRequest,
  getAnalyticsConsent,
);
router.patch(
  "/consent",
  attendee,
  emptyAnalyticsQuery,
  analyticsConsentBody,
  validateRequest,
  updateAnalyticsConsent,
);
router.post(
  "/events",
  attendee,
  viewLimit,
  emptyAnalyticsQuery,
  trackEventBody,
  validateRequest,
  trackAnalyticsEvent,
);
router.get(
  "/exhibitor/expos/:expoId",
  authorize(roles.EXHIBITOR),
  id,
  analyticsQuery(),
  validateRequest,
  getOwnExpoAnalytics,
);
router.get(
  "/expos/:expoId/export",
  admin,
  id,
  exportQuery,
  validateRequest,
  exportExpoReport,
);

for (const report of reportTypes) {
  const validation =
    report === "sessions" || report === "overview"
      ? sessionAnalyticsQuery
      : report === "booth-traffic"
        ? trafficQuery
        : analyticsQuery();
  router.get(
    "/expos/:expoId/" + report,
    admin,
    id,
    validation,
    validateRequest,
    getExpoAnalytics(report),
  );
}

export default router;
