import { Router } from "express";
import {
  createAdmin,
  editAdmin,
  updateAdminStatus,
  getProfile,
  updateProfile,
  setProfileImage,
  removeProfileImage,
  listUsers,
  getUser,
  updateUserStatus,
} from "../controllers/userController.js";
import { roles } from "../constants/roles.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import { uploadProfileImage } from "../middleware/uploadMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  createAdminValidator,
  editAdminValidator,
  listUsersValidator,
  profileValidator,
  statusValidator,
  userIdValidator,
} from "../validators/userValidator.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(protect, requireClientOrigin);

router.get("/profile", getProfile);
router.patch("/profile", profileValidator, validateRequest, updateProfile);
router.patch("/profile/image", uploadProfileImage, setProfileImage);
router.delete("/profile/image", removeProfileImage);

router.use(authorize(roles.ADMIN));
router.post("/admins", createAdminValidator, validateRequest, createAdmin);
router.patch(
  "/admins/:id",
  userIdValidator,
  editAdminValidator,
  validateRequest,
  editAdmin,
);
router.patch(
  "/admins/:id/status",
  userIdValidator,
  statusValidator,
  validateRequest,
  updateAdminStatus,
);
router.get("/", listUsersValidator, validateRequest, listUsers);
router.get("/:id", userIdValidator, validateRequest, getUser);
router.patch(
  "/:id/status",
  userIdValidator,
  statusValidator,
  validateRequest,
  updateUserStatus,
);

export default router;
