import { Router } from "express";
import {
  createConversation,
  getConversation,
  getMyConversations,
  getUnreadCount,
} from "../controllers/conversationController.js";
import {
  getMessages,
  readMessages,
  sendMessage,
} from "../controllers/messageController.js";
import { protect, requireClientOrigin } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateMiddleware.js";
import {
  conversationListValidator,
  emptyChatQuery,
  messageListValidator,
} from "../validators/chatValidator.js";
import { layoutId } from "../validators/floorPlanValidator.js";

const router = Router();
const id = layoutId("conversationId");
const detail = [id, emptyChatQuery, validateRequest];
router.use(protect, requireClientOrigin);
router.post("/", emptyChatQuery, validateRequest, createConversation);
router.get(
  "/my",
  conversationListValidator,
  validateRequest,
  getMyConversations,
);
router.get("/unread-count", emptyChatQuery, validateRequest, getUnreadCount);
router.get(
  "/:conversationId/messages",
  id,
  messageListValidator,
  validateRequest,
  getMessages,
);
router.post("/:conversationId/messages", detail, sendMessage);
router.patch("/:conversationId/read", detail, readMessages);
router.get("/:conversationId", detail, getConversation);

export default router;
