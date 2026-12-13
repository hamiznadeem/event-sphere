import { chatTypes } from "../constants/chatTypes.js";
import { notificationTypes } from "../constants/notificationTypes.js";
import { roles } from "../constants/roles.js";
import Conversation from "../models/Conversation.js";
import Exhibitor from "../models/Exhibitor.js";
import ExpoApplication from "../models/ExpoApplication.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import Expo from "../models/Expo.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";
import { chatEligibility, isChatExpo } from "./chatEligibility.js";
import { saveNotices } from "./notificationService.js";

export const chatUserFields = "name profileImage role isActive tokenVersion";
export const chatExpoFields = "title status startDate endDate createdBy";

export function unreadByConversation(ids, userId) {
  return Message.aggregate([
    {
      $match: {
        conversation: { $in: ids },
        sender: { $ne: userId },
        readAt: null,
      },
    },
    { $group: { _id: "$conversation", count: { $sum: 1 } } },
  ]);
}

export async function unreadChatCounts(userId) {
  const ids = await Conversation.distinct("_id", { participants: userId });
  const rows = await unreadByConversation(ids, userId);
  return {
    unreadCount: rows.reduce((total, row) => total + row.count, 0),
    unreadConversations: rows.length,
  };
}

export async function findConversation(id, userId, dbSession = null) {
  const conversation = await Conversation.findOne({
    _id: id,
    participants: userId,
  }).session(dbSession);
  if (!conversation) rejectWrite(404, "Conversation not found");
  return conversation;
}

export async function canCommunicate(conversation) {
  const [expo, users] = await Promise.all([
    Expo.findById(conversation.expo).select(chatExpoFields),
    User.find({ _id: { $in: conversation.participants } }).select(
      chatUserFields,
    ),
  ]);
  return Boolean(
    await chatEligibility(expo, users, conversation.conversationType),
  );
}

export async function requireCommunication(conversation) {
  if (!(await canCommunicate(conversation)))
    rejectWrite(403, "This conversation is read-only");
}

async function lockExpo(id, dbSession) {
  const expo = await Expo.findById(id).session(dbSession);
  if (!expo) rejectWrite(404, "Expo not found");
  if (!isChatExpo(expo))
    rejectWrite(403, "Communication is closed for this expo");
  await Expo.updateOne(
    { _id: expo.id },
    { $inc: { __v: 1 } },
    { session: dbSession, timestamps: false },
  );
  return expo;
}

async function lockParticipants(expo, type, ids, actor, dbSession) {
  const sorted = ids.map(String).sort();
  const users = await User.find({ _id: { $in: sorted } })
    .select(chatUserFields)
    .sort({ _id: 1 })
    .session(dbSession);
  const current = users.find((user) => user.id === actor.id);
  if (
    !current?.isActive ||
    current.tokenVersion !== actor.tokenVersion ||
    (actor.expiresAt && actor.expiresAt <= Date.now())
  )
    rejectWrite(401, "Authentication required");
  if (users.length !== 2 || users.some((user) => !user.isActive))
    rejectWrite(403, "This conversation is read-only");

  // A shared Expo write protects layout and registration changes. These writes also
  // coordinate with account auth changes and applications that can close independently.
  for (const user of users) {
    await User.updateOne(
      { _id: user.id },
      { $inc: { __v: 1 } },
      { session: dbSession, timestamps: false },
    );
  }
  const applications = await chatEligibility(expo, users, type, dbSession);
  if (!applications)
    rejectWrite(403, "Communication is unavailable for these participants");
  for (const application of applications.sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    await ExpoApplication.updateOne(
      { _id: application.id },
      { $inc: { __v: 1 } },
      { session: dbSession, timestamps: false },
    );
  }
}

async function recipientFor(
  expo,
  { conversationType, exhibitorId },
  actor,
  dbSession,
) {
  if (
    conversationType === chatTypes.EXHIBITOR_ORGANIZER &&
    actor.role === roles.EXHIBITOR
  ) {
    if (exhibitorId)
      rejectWrite(400, "The organizer is selected from the expo");
    return expo.createdBy;
  }
  const allowed =
    (conversationType === chatTypes.ATTENDEE_EXHIBITOR &&
      actor.role === roles.ATTENDEE) ||
    (conversationType === chatTypes.EXHIBITOR_EXHIBITOR &&
      actor.role === roles.EXHIBITOR) ||
    (conversationType === chatTypes.EXHIBITOR_ORGANIZER &&
      actor.role === roles.ADMIN &&
      expo.createdBy.equals(actor.id));
  if (!allowed) rejectWrite(403, "You cannot start this type of conversation");
  if (!exhibitorId) rejectWrite(400, "Provide an exhibitor ID");
  const profile = await Exhibitor.findById(exhibitorId)
    .select("user")
    .session(dbSession);
  if (!profile) rejectWrite(404, "Exhibitor not found");
  return profile.user;
}

export function startConversation(input, actor) {
  return applicationTransaction(async (dbSession) => {
    const expo = await lockExpo(input.expoId, dbSession);
    const recipient = await recipientFor(expo, input, actor, dbSession);
    if (recipient.equals(actor.id))
      rejectWrite(400, "You cannot chat with yourself");
    const participants = [actor.id, String(recipient)].sort();
    await lockParticipants(
      expo,
      input.conversationType,
      participants,
      actor,
      dbSession,
    );
    const filter = {
      expo: expo.id,
      conversationType: input.conversationType,
      participantKey: participants.join(":"),
    };
    const existing = await Conversation.findOne(filter).session(dbSession);
    if (existing) return { conversation: existing, created: false };
    const [conversation] = await Conversation.create(
      [{ ...filter, participants, createdBy: actor.id }],
      { session: dbSession },
    );
    return { conversation, created: true };
  });
}

export function sendChatMessage(conversationId, input, actor) {
  return applicationTransaction(async (dbSession) => {
    const conversation = await findConversation(
      conversationId,
      actor.id,
      dbSession,
    );
    const expo = await lockExpo(conversation.expo, dbSession);
    await lockParticipants(
      expo,
      conversation.conversationType,
      conversation.participants,
      actor,
      dbSession,
    );
    const filter = {
      conversation: conversation.id,
      sender: actor.id,
      clientMessageId: input.clientMessageId,
    };
    const existing = await Message.findOne(filter).session(dbSession);
    if (existing) {
      if (existing.content !== input.content)
        rejectWrite(
          409,
          "This client message ID already belongs to different content",
        );
      return { conversation, message: existing, created: false };
    }

    const createdAt = new Date(
      Math.max(Date.now(), (conversation.lastMessageAt?.getTime() ?? 0) + 1),
    );
    const message = new Message({
      ...filter,
      content: input.content,
      createdAt,
    });
    await message.save({ session: dbSession });
    await Conversation.updateOne(
      { _id: conversation.id },
      {
        $set: {
          lastMessage: message.id,
          lastMessageAt: createdAt,
          updatedAt: createdAt,
        },
      },
      { session: dbSession, timestamps: false },
    );
    const notices = await saveNotices(
      conversation.participants.filter((id) => String(id) !== actor.id),
      notificationTypes.NEW_MESSAGE,
      {
        expo: expo.id,
        sender: actor.id,
        relatedType: "conversation",
        relatedId: conversation.id,
        key: "NEW_MESSAGE:" + message.id,
        preference: "chatNotifications",
      },
      dbSession,
    );
    return { conversation, message, created: true, notices };
  });
}

export function markChatRead(conversationId, lastReadMessageId, actor) {
  return applicationTransaction(async (dbSession) => {
    const conversation = await findConversation(
      conversationId,
      actor.id,
      dbSession,
    );
    const expo = await lockExpo(conversation.expo, dbSession);
    await lockParticipants(
      expo,
      conversation.conversationType,
      conversation.participants,
      actor,
      dbSession,
    );
    const anchor = await Message.findOne({
      _id: lastReadMessageId,
      conversation: conversation.id,
    }).session(dbSession);
    if (!anchor) rejectWrite(404, "Message not found");
    const unread = {
      conversation: conversation.id,
      sender: { $ne: actor.id },
      readAt: null,
    };
    const readAt = new Date();
    const { modifiedCount } = await Message.updateMany(
      {
        ...unread,
        $or: [
          { createdAt: { $lt: anchor.createdAt } },
          { createdAt: anchor.createdAt, _id: { $lte: anchor._id } },
        ],
      },
      { $set: { readAt } },
      { session: dbSession },
    );
    const unreadCount = await Message.countDocuments(unread).session(dbSession);
    return {
      conversation,
      modifiedCount,
      data: {
        conversationId: conversation.id,
        readerId: actor.id,
        lastReadMessageId: anchor.id,
        readAt: modifiedCount ? readAt : null,
        unreadCount,
      },
    };
  });
}
