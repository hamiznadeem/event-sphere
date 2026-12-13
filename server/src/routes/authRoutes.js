import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  changePassword,
  forgotPassword,
  getMe,
  login,
  logout,
  register,
  resetPassword,
} from "../controllers/authController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  changePasswordValidator,
  forgotPasswordValidator,
  loginValidator,
  registerValidator,
  resetPasswordValidator,
} from "../validators/authValidator.js";

const router = Router();

function authLimiter(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Try again later." },
  });
}

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(requireClientOrigin);

router.post(
  "/register",
  authLimiter(20),
  registerValidator,
  validateRequest,
  register,
);
router.post("/login", authLimiter(20), loginValidator, validateRequest, login);
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);
router.post(
  "/forgot-password",
  authLimiter(5),
  forgotPasswordValidator,
  validateRequest,
  forgotPassword,
);
router.post(
  "/reset-password",
  authLimiter(15),
  resetPasswordValidator,
  validateRequest,
  resetPassword,
);
router.patch(
  "/change-password",
  protect,
  changePasswordValidator,
  validateRequest,
  changePassword,
);

export default router;
