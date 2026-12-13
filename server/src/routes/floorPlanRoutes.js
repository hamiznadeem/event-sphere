import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  checkFloorImageEditable,
  createFloorPlan,
  deleteFloorPlan,
  getFloorPlan,
  getFloorPlans,
  publishFloorPlan,
  removeFloorImage,
  unpublishFloorPlan,
  updateFloorPlan,
  uploadFloorImage,
} from "../controllers/floorPlanController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { uploadFloorPlanImage } from "../middleware/uploadMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  createFloorPlanValidator,
  floorPlanListValidator,
  layoutId,
  updateFloorPlanValidator,
} from "../validators/floorPlanValidator.js";

const router = Router();
const id = layoutId("id");
router.use(protect, authorize(roles.ADMIN), requireClientOrigin);
router.post("/", createFloorPlanValidator, validateRequest, createFloorPlan);
router.get("/", floorPlanListValidator, validateRequest, getFloorPlans);
router.get("/:id", id, validateRequest, getFloorPlan);
router.patch(
  "/:id",
  id,
  updateFloorPlanValidator,
  validateRequest,
  updateFloorPlan,
);
router.delete("/:id", id, validateRequest, deleteFloorPlan);
router.patch(
  "/:id/image",
  id,
  validateRequest,
  checkFloorImageEditable,
  uploadFloorPlanImage,
  uploadFloorImage,
);
router.delete("/:id/image", id, validateRequest, removeFloorImage);
router.patch("/:id/publish", id, validateRequest, publishFloorPlan);
router.patch("/:id/unpublish", id, validateRequest, unpublishFloorPlan);

export default router;
