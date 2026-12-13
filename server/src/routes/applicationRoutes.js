import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  approveApplication,
  getApplicationById,
  getApplications,
  getMyApplication,
  getMyApplications,
  rejectApplication,
  submitApplication,
  withdrawApplication,
} from "../controllers/applicationController.js";
import { loadOwnExhibitor } from "../controllers/exhibitorController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  adminApplicationsValidator,
  applicationId,
  myApplicationsValidator,
  rejectApplicationValidator,
  submitApplicationValidator,
} from "../validators/applicationValidator.js";

const router = Router();
const exhibitorOnly = authorize(roles.EXHIBITOR);

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(protect, requireClientOrigin);
router.post(
  "/",
  exhibitorOnly,
  submitApplicationValidator,
  validateRequest,
  submitApplication,
);
router.use("/my", exhibitorOnly, loadOwnExhibitor);
router.get("/my", myApplicationsValidator, validateRequest, getMyApplications);
router.get("/my/:id", applicationId, validateRequest, getMyApplication);
router.patch(
  "/my/:id/withdraw",
  applicationId,
  validateRequest,
  withdrawApplication,
);

router.use(authorize(roles.ADMIN));
router.get("/", adminApplicationsValidator, validateRequest, getApplications);
router.get("/:id", applicationId, validateRequest, getApplicationById);
router.patch(
  "/:id/approve",
  applicationId,
  validateRequest,
  approveApplication,
);
router.patch(
  "/:id/reject",
  applicationId,
  rejectApplicationValidator,
  validateRequest,
  rejectApplication,
);

export default router;
