import Message from "../models/Message.js";
import { publishNotices } from "../services/notificationService.js";
import { limitChat } from "../services/chatLimits.js";
import {
  findConversation,
  markChatRead,
  sendChatMessage,
} from "../services/chatService.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";
import { messageInput, readInput } from "../validators/chatValidator.js";

export async function sendMessage(req, res) {
  limitChat(req.user.id, "send");
  const result = await sendChatMessage(
    req.params.conversationId,
    messageInput(req.body),
    req.user,
  );
  if (result.created) {
    await req.app.locals.chat?.message(result);
    await publishNotices(req, result.notices);
  }
  return res.status(result.created ? 201 : 200).json({
    success: true,
    message: result.created ? "Message sent" : "Message already saved",
    data: { message: result.message.toView() },
  });
}

export async function getMessages(req, res) {
  const conversation = await findConversation(
    req.params.conversationId,
    req.user.id,
  );
  const direction = req.query.sort === "oldest" ? 1 : -1;
  const filter = { conversation: conversation.id };
  const match = literalSearch(req.query.search);
  if (match) filter.content = match;
  const { records, pagination } = await listLayoutRecords(
    Message,
    filter,
    { ...req.query, limit: req.query.limit ?? 30 },
    "totalMessages",
    (query) => query.populate("sender", "name"),
    { createdAt: direction, _id: direction },
  );
  return res.json({
    success: true,
    message: "Messages retrieved",
    data: {
      messages: records.map((message) => message.toView()),
      pagination,
    },
  });
}

export async function readMessages(req, res) {
  limitChat(req.user.id, "read");
  const { lastReadMessageId } = readInput(req.body);
  const result = await markChatRead(
    req.params.conversationId,
    lastReadMessageId,
    req.user,
  );
  if (result.modifiedCount) await req.app.locals.chat?.read(result);
  return res.json({
    success: true,
    message: "Read status updated",
    data: result.data,
  });
}
