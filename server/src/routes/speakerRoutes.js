import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  checkSpeakerExists,
  createSpeaker,
  deleteSpeaker,
  getSpeaker,
  getSpeakers,
  removeSpeakerImage,
  updateSpeaker,
  updateSpeakerStatus,
  uploadSpeakerImage,
} from "../controllers/speakerController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { uploadSpeakerProfileImage } from "../middleware/uploadMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import {
  createSpeakerValidator,
  speakerListValidator,
  updateSpeakerValidator,
} from "../validators/speakerValidator.js";
import { statusValidator } from "../validators/userValidator.js";

const router = Router();
const id = layoutId("id");
const validId = [id, validateRequest];
router.use(protect, authorize(roles.ADMIN), requireClientOrigin);
router.post("/", createSpeakerValidator, validateRequest, createSpeaker);
router.get("/", speakerListValidator, validateRequest, getSpeakers);
router.get("/:id", validId, getSpeaker);
router.patch(
  "/:id",
  id,
  updateSpeakerValidator,
  validateRequest,
  updateSpeaker,
);
router.delete("/:id", validId, deleteSpeaker);
router.patch(
  "/:id/status",
  id,
  statusValidator,
  validateRequest,
  updateSpeakerStatus,
);
router.patch(
  "/:id/image",
  validId,
  checkSpeakerExists,
  uploadSpeakerProfileImage,
  uploadSpeakerImage,
);
router.delete("/:id/image", validId, removeSpeakerImage);

export default router;
