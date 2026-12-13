import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  createBookmark,
  deleteBookmark,
  getBookmarkStatus,
  getMyBookmarks,
} from "../controllers/bookmarkController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  bookmarkListValidator,
  bookmarkStatusValidator,
  createBookmarkValidator,
} from "../validators/bookmarkValidator.js";
import {
  emptyRegistrationBody,
  emptyRegistrationQuery,
} from "../validators/eventRegistrationValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";

const router = Router();
router.use(protect, authorize(roles.ATTENDEE), requireClientOrigin);
router.post(
  "/",
  createBookmarkValidator,
  emptyRegistrationQuery,
  validateRequest,
  createBookmark,
);
router.get("/my", bookmarkListValidator, validateRequest, getMyBookmarks);
router.get(
  "/status",
  bookmarkStatusValidator,
  validateRequest,
  getBookmarkStatus,
);
router.delete(
  "/:bookmarkId",
  layoutId("bookmarkId"),
  emptyRegistrationBody,
  emptyRegistrationQuery,
  validateRequest,
  deleteBookmark,
);

export default router;
