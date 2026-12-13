import { applicationStatus } from "../constants/applicationStatus.js";
import { chatTypes } from "../constants/chatTypes.js";
import { roles } from "../constants/roles.js";
import Conversation from "../models/Conversation.js";
import Expo from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import Exhibitor from "../models/Exhibitor.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  allocatedBooths,
  chatEligibility,
  isChatExpo,
  neighboringBooths,
} from "../services/chatEligibility.js";
import { limitChat } from "../services/chatLimits.js";
import {
  chatExpoFields,
  chatUserFields,
  findConversation,
  startConversation,
  unreadByConversation,
  unreadChatCounts,
} from "../services/chatService.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";
import { conversationInput } from "../validators/chatValidator.js";

const details = [
  { path: "expo", select: chatExpoFields },
  { path: "participants", select: chatUserFields },
  { path: "lastMessage", select: "content sender createdAt" },
];

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    profileImage: user.profileImage ?? null,
  };
}

async function describe(conversation, userId, unreadCount) {
  const {
    id,
    conversationType,
    participants,
    expo,
    lastMessage,
    lastMessageAt,
    createdAt,
  } = conversation;
  return {
    id,
    conversationType,
    expo: expo ? { id: expo.id, title: expo.title, status: expo.status } : null,
    participants: participants.map(safeUser),
    otherParticipant:
      participants
        .filter((participant) => participant.id !== userId)
        .map(safeUser)[0] ?? null,
    lastMessage: lastMessage
      ? {
          id: lastMessage.id,
          content: lastMessage.content,
          sender: String(lastMessage.sender),
          createdAt: lastMessage.createdAt,
        }
      : null,
    lastMessageAt,
    createdAt,
    unreadCount,
    canSendMessages: Boolean(
      await chatEligibility(expo, participants, conversationType),
    ),
  };
}

export async function createConversation(req, res) {
  limitChat(req.user.id, "create");
  const { conversation, created } = await startConversation(
    conversationInput(req.body),
    req.user,
  );
  if (created) await req.app.locals.analytics?.changed([conversation.expo]);
  const unreadCount = await Message.countDocuments({
    conversation: conversation.id,
    sender: { $ne: req.user.id },
    readAt: null,
  });
  conversation.$session(null);
  await conversation.populate(details);
  return res.status(created ? 201 : 200).json({
    success: true,
    message: created ? "Conversation created" : "Conversation retrieved",
    data: {
      conversation: await describe(conversation, req.user.id, unreadCount),
    },
  });
}

export async function getMyConversations(req, res) {
  const { expoId, conversationType, sort, search } = req.query;
  const filter = { participants: req.user.id };
  if (expoId) filter.expo = expoId;
  if (conversationType) filter.conversationType = conversationType;
  const match = literalSearch(search);
  if (match) {
    const [expos, users] = await Promise.all([
      Expo.distinct("_id", { title: match }),
      User.distinct("_id", { name: match, _id: { $ne: req.user.id } }),
    ]);
    filter.$or = [{ expo: { $in: expos } }, { participants: { $in: users } }];
  }
  const direction = sort === "oldest" ? 1 : -1;
  const { records, pagination } = await listLayoutRecords(
    Conversation,
    filter,
    req.query,
    "totalConversations",
    (query) => query.populate(details),
    { updatedAt: direction, _id: direction },
  );
  const unread = await unreadByConversation(
    records.map((record) => record._id),
    req.user._id,
  );
  const counts = new Map(unread.map(({ _id, count }) => [String(_id), count]));
  const conversations = await Promise.all(
    records.map((record) =>
      describe(record, req.user.id, counts.get(record.id) ?? 0),
    ),
  );
  return res.json({
    success: true,
    message: "Conversations retrieved",
    data: { conversations, pagination },
  });
}

export async function getConversation(req, res) {
  const conversation = await findConversation(
    req.params.conversationId,
    req.user.id,
  );
  const unreadCount = await Message.countDocuments({
    conversation: conversation.id,
    sender: { $ne: req.user.id },
    readAt: null,
  });
  await conversation.populate(details);
  return res.json({
    success: true,
    message: "Conversation retrieved",
    data: {
      conversation: await describe(conversation, req.user.id, unreadCount),
    },
  });
}

export async function getUnreadCount(req, res) {
  return res.json({
    success: true,
    message: "Unread count retrieved",
    data: await unreadChatCounts(req.user._id),
  });
}

export async function getMyNeighbors(req, res) {
  const expo = await Expo.findById(req.params.expoId);
  if (!isChatExpo(expo)) rejectWrite(404, "Expo not found");
  const profile = await Exhibitor.findOne({ user: req.user.id }).select("_id");
  if (!profile) rejectWrite(403, "An exhibitor profile is required");
  const approved = { expo: expo.id, status: applicationStatus.APPROVED };
  const application = await ExpoApplication.findOne({
    ...approved,
    exhibitor: profile.id,
  });
  if (!application)
    rejectWrite(403, "An approved expo application is required");
  const [own] = await allocatedBooths(expo.id, {
    exhibitor: profile.id,
    application: application.id,
  });
  if (!own) rejectWrite(403, "An allocated booth is required");

  const candidates = (
    await allocatedBooths(expo.id, {
      floorPlan: own.floor.id,
      exhibitor: { $ne: profile.id },
    })
  ).filter((candidate) => neighboringBooths(own, candidate));
  const applications = await ExpoApplication.find({
    ...approved,
    _id: { $in: candidates.map(({ reservation }) => reservation.application) },
  }).select("exhibitor");
  const appsById = new Map(
    applications.map((app) => [app.id, String(app.exhibitor)]),
  );
  const companies = await Exhibitor.find({
    _id: { $in: candidates.map(({ reservation }) => reservation.exhibitor) },
  }).select("user companyName logo");
  const activeUsers = await User.distinct("_id", {
    _id: { $in: companies.map((company) => company.user) },
    role: roles.EXHIBITOR,
    isActive: true,
  });
  const active = new Set(activeUsers.map(String));
  const companyById = new Map(
    companies
      .filter((company) => active.has(String(company.user)))
      .map((company) => [company.id, company]),
  );
  const conversations = await Conversation.find({
    expo: expo.id,
    participants: req.user.id,
    conversationType: chatTypes.EXHIBITOR_EXHIBITOR,
  }).select("participants");
  const conversationIds = new Map(
    conversations.map((record) => [
      String(record.participants.find((id) => !id.equals(req.user.id))),
      record.id,
    ]),
  );
  const neighbors = candidates
    .flatMap(({ reservation, booth, floor }) => {
      const company = companyById.get(String(reservation.exhibitor));
      if (
        !company ||
        appsById.get(String(reservation.application)) !== company.id
      )
        return [];
      return [
        {
          exhibitorId: company.id,
          companyName: company.companyName,
          logo: company.logo ?? null,
          boothNumber: booth.boothNumber,
          floorPlanName: floor.name,
          conversationId: conversationIds.get(String(company.user)) ?? null,
        },
      ];
    })
    .sort((a, b) => a.boothNumber.localeCompare(b.boothNumber));
  return res.json({
    success: true,
    message: "Neighboring exhibitors retrieved",
    data: { neighbors },
  });
}
