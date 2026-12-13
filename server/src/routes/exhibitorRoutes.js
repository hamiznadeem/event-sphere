import { Router } from "express";
import { roles } from "../constants/roles.js";
import {
  createExhibitorProfile,
  getExhibitorById,
  getExhibitorProfile,
  getExhibitors,
  loadOwnExhibitor,
  removeCompanyLogo,
  setCompanyLogo,
  updateExhibitorProfile,
} from "../controllers/exhibitorController.js";
import {
  downloadDocument,
  downloadReviewDocument,
  getDocuments,
  removeDocument,
  uploadDocument,
} from "../controllers/exhibitorDocumentController.js";
import {
  addProduct,
  addStaff,
  getProducts,
  getStaff,
  loadProduct,
  removeProduct,
  removeProductImage,
  removeStaff,
  setProductImage,
  updateProduct,
  updateStaff,
} from "../controllers/exhibitorCatalogController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import {
  uploadBusinessDocument,
  uploadCompanyLogo,
  uploadProductImage,
} from "../middleware/uploadMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  addProductValidator,
  addStaffValidator,
  adminExhibitorsValidator,
  createCompanyValidator,
  documentId,
  documentValidator,
  exhibitorId,
  productId,
  staffId,
  updateCompanyValidator,
  updateProductValidator,
  updateStaffValidator,
} from "../validators/exhibitorValidator.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(protect, requireClientOrigin);
router.use("/profile", authorize(roles.EXHIBITOR));
router.post(
  "/profile",
  createCompanyValidator,
  validateRequest,
  createExhibitorProfile,
);
router.use("/profile", loadOwnExhibitor);
router.get("/profile", getExhibitorProfile);
router.patch(
  "/profile",
  updateCompanyValidator,
  validateRequest,
  updateExhibitorProfile,
);
router.patch("/profile/logo", uploadCompanyLogo, setCompanyLogo);
router.delete("/profile/logo", removeCompanyLogo);

router.post(
  "/profile/documents",
  uploadBusinessDocument,
  documentValidator,
  validateRequest,
  uploadDocument,
);
router.get("/profile/documents", getDocuments);
router.get(
  "/profile/documents/:documentId/download",
  documentId,
  validateRequest,
  downloadDocument,
);
router.delete(
  "/profile/documents/:documentId",
  documentId,
  validateRequest,
  removeDocument,
);

router.post(
  "/profile/products",
  addProductValidator,
  validateRequest,
  addProduct,
);
router.get("/profile/products", getProducts);
router.patch(
  "/profile/products/:productId",
  productId,
  updateProductValidator,
  validateRequest,
  loadProduct,
  updateProduct,
);
router.delete(
  "/profile/products/:productId",
  productId,
  validateRequest,
  loadProduct,
  removeProduct,
);
router.patch(
  "/profile/products/:productId/image",
  productId,
  validateRequest,
  loadProduct,
  uploadProductImage,
  setProductImage,
);
router.delete(
  "/profile/products/:productId/image",
  productId,
  validateRequest,
  loadProduct,
  removeProductImage,
);

router.post("/profile/staff", addStaffValidator, validateRequest, addStaff);
router.get("/profile/staff", getStaff);
router.patch(
  "/profile/staff/:staffId",
  staffId,
  updateStaffValidator,
  validateRequest,
  updateStaff,
);
router.delete("/profile/staff/:staffId", staffId, validateRequest, removeStaff);

router.use(authorize(roles.ADMIN));
router.get("/", adminExhibitorsValidator, validateRequest, getExhibitors);
router.get("/:exhibitorId", exhibitorId, validateRequest, getExhibitorById);
router.get(
  "/:exhibitorId/documents/:documentId/download",
  exhibitorId,
  documentId,
  validateRequest,
  downloadReviewDocument,
);

export default router;
