import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  allocateBooth,
  approveReservation,
  cancelMyReservation,
  cancelReservation,
  getMyReservation,
  getMyReservations,
  getReservation,
  getReservations,
  rejectReservation,
  reserveBooth,
} from "../controllers/reservationController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import { layoutId } from "../validators/floorPlanValidator.js";
import {
  adminReservationListValidator,
  allocateValidator,
  cancelReservationValidator,
  ownReservationListValidator,
  rejectReservationValidator,
  reserveValidator,
} from "../validators/reservationValidator.js";

const router = Router();
const id = layoutId("id");
const exhibitor = authorize(roles.EXHIBITOR);
router.use(protect, requireClientOrigin);
router.post("/", exhibitor, reserveValidator, validateRequest, reserveBooth);
router.get(
  "/my",
  exhibitor,
  ownReservationListValidator,
  validateRequest,
  getMyReservations,
);
router.get("/my/:id", exhibitor, id, validateRequest, getMyReservation);
router.patch(
  "/my/:id/cancel",
  exhibitor,
  id,
  cancelReservationValidator,
  validateRequest,
  cancelMyReservation,
);
router.use(authorize(roles.ADMIN));
router.post("/allocate", allocateValidator, validateRequest, allocateBooth);
router.get(
  "/",
  adminReservationListValidator,
  validateRequest,
  getReservations,
);
router.get("/:id", id, validateRequest, getReservation);
router.patch("/:id/approve", id, validateRequest, approveReservation);
router.patch(
  "/:id/reject",
  id,
  rejectReservationValidator,
  validateRequest,
  rejectReservation,
);
router.patch(
  "/:id/cancel",
  id,
  cancelReservationValidator,
  validateRequest,
  cancelReservation,
);

export default router;
