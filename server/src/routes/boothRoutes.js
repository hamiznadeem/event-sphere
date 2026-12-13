import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  createBooth,
  deleteBooth,
  disableBooth,
  enableBooth,
  getAvailableBooths,
  getBooth,
  getBooths,
  updateBooth,
} from "../controllers/boothController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  adminBoothListValidator,
  availableBoothListValidator,
  createBoothValidator,
  updateBoothValidator,
} from "../validators/boothValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";

const router = Router();
const id = layoutId("id");
router.use(protect, requireClientOrigin);
router.get(
  "/available/:expoId",
  authorize(roles.EXHIBITOR),
  layoutId("expoId"),
  availableBoothListValidator,
  validateRequest,
  getAvailableBooths,
);
router.use(authorize(roles.ADMIN));
router.post("/", createBoothValidator, validateRequest, createBooth);
router.get("/", adminBoothListValidator, validateRequest, getBooths);
router.get("/:id", id, validateRequest, getBooth);
router.patch("/:id", id, updateBoothValidator, validateRequest, updateBooth);
router.delete("/:id", id, validateRequest, deleteBooth);
router.patch("/:id/enable", id, validateRequest, enableBooth);
router.patch("/:id/disable", id, validateRequest, disableBooth);

export default router;
