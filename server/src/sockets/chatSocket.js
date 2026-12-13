import { authConfig } from "../config/auth.js";
import Conversation from "../models/Conversation.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { limitChat } from "../services/chatLimits.js";
import {
  canCommunicate,
  findConversation,
  markChatRead,
  requireCommunication,
  sendChatMessage,
} from "../services/chatService.js";
import {
  messageInput,
  readInput,
  roomInput,
} from "../validators/chatValidator.js";
import { authenticatedSocketUser } from "./socketAuth.js";

const typingTimeout = 5000;
const maxConversationRooms = 20;
const userRoom = (id) => "user:" + id;
const conversationRoom = (id) => "conversation:" + id;

export function configureChat(io, notifications) {
  const typing = new Map();
  const registry = io.of("/");

  function userSockets(id) {
    const ids = registry.adapter.rooms.get(userRoom(id)) ?? [];
    return [...ids]
      .map((socketId) => registry.sockets.get(socketId))
      .filter(Boolean);
  }

  async function deliver(
    conversation,
    events,
    { except, joinedOnly = false } = {},
  ) {
    try {
      if (!(await canCommunicate(conversation))) return;
      for (const member of conversation.participants.map(String)) {
        if (member === except) continue;
        for (const socket of userSockets(member)) {
          if (
            joinedOnly &&
            !socket.rooms.has(conversationRoom(conversation.id))
          )
            continue;
          if (!(await authenticatedSocketUser(socket))) continue;
          for (const [event, payload] of events) socket.emit(event, payload);
        }
      }
    } catch {
      // A transient delivery failure does not change the persisted write.
      console.error("Could not deliver a chat update.");
    }
  }

  async function announcePresence(userId, online) {
    try {
      const conversations = await Conversation.find({
        participants: userId,
      }).select("participants conversationType expo");
      if (Boolean(userSockets(userId).length) !== online) return;
      await Promise.all(
        conversations
          .filter(
            (record) =>
              registry.adapter.rooms.get(conversationRoom(record.id))?.size,
          )
          .map((conversation) =>
            deliver(
              conversation,
              [
                [
                  "presence:updated",
                  { conversationId: conversation.id, userId, online },
                ],
              ],
              { except: userId, joinedOnly: true },
            ),
          ),
      );
    } catch {
      console.error("Could not update chat presence.");
    }
  }

  function clearTyping(socket, id) {
    const socketTyping = typing.get(socket.id);
    const current = socketTyping?.get(id);
    if (!current) return;
    clearTimeout(current.timer);
    socketTyping.delete(id);
    if (!socketTyping.size) typing.delete(socket.id);
    const userId = socket.data.userId;
    if (userSockets(userId).some((other) => typing.get(other.id)?.has(id)))
      return;
    return deliver(
      current.conversation,
      [["typing:stopped", { conversationId: id, userId }]],
      { except: userId, joinedOnly: true },
    );
  }

  function setTyping(socket, conversation) {
    const socketTyping = typing.get(socket.id) ?? new Map();
    const current = socketTyping.get(conversation.id);
    if (current) clearTimeout(current.timer);
    const timer = setTimeout(() => {
      void clearTyping(socket, conversation.id);
    }, typingTimeout).unref();
    socketTyping.set(conversation.id, { conversation, timer });
    typing.set(socket.id, socketTyping);
    return deliver(
      conversation,
      [
        [
          "typing:started",
          { conversationId: conversation.id, userId: socket.data.userId },
        ],
      ],
      { except: socket.data.userId, joinedOnly: true },
    );
  }

  const chat = {
    message({ conversation, message }) {
      return deliver(conversation, [
        ["message:new", message.toView()],
        [
          "conversation:updated",
          {
            conversationId: conversation.id,
            reason: "message",
            lastMessageAt: message.createdAt,
          },
        ],
      ]);
    },
    read({ conversation, data }) {
      return deliver(conversation, [
        ["message:read", data],
        [
          "conversation:updated",
          { conversationId: conversation.id, reason: "read" },
        ],
      ]);
    },
    disconnectUser(id, token) {
      for (const socket of userSockets(id)) {
        if (!token || socket.request.cookies?.[authConfig.cookieName] === token)
          socket.disconnect(true);
      }
    },
  };

  io.on("connection", (socket) => {
    const { userId, expiresAt } = socket.data;
    const firstConnection = !userSockets(userId).length;
    socket.join(userRoom(userId));
    if (firstConnection) void announcePresence(userId, true);

    let expiryTimer;
    function enforceExpiry() {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        socket.disconnect(true);
        return;
      }
      expiryTimer = setTimeout(
        enforceExpiry,
        Math.min(remaining, 2_147_483_647),
      ).unref();
    }

    function on(event, budget, handle) {
      socket.on(event, async (payload, ack) => {
        if (typeof ack !== "function") return;
        try {
          limitChat(userId, budget);
          const user = await authenticatedSocketUser(socket);
          if (!user) rejectWrite(401, "Authentication required");
          const { message, data } = await handle(payload, user);
          ack({ success: true, message, data });
        } catch (error) {
          ack({
            success: false,
            status: error.status ?? 500,
            message: error.publicMessage ?? "Something went wrong",
          });
        }
      });
    }

    on("conversation:join", "room", async (payload, user) => {
      const conversation = await findConversation(roomInput(payload), user.id);
      await requireCommunication(conversation);
      const room = conversationRoom(conversation.id);
      const other = String(
        conversation.participants.find((id) => !id.equals(user.id)),
      );
      let online = false;
      for (const connection of userSockets(other)) {
        if (await authenticatedSocketUser(connection)) {
          online = true;
          break;
        }
      }
      if (!(await authenticatedSocketUser(socket)))
        rejectWrite(401, "Authentication required");
      const joinedConversations = [...socket.rooms].filter((name) =>
        name.startsWith("conversation:"),
      );
      if (
        !socket.rooms.has(room) &&
        joinedConversations.length >= maxConversationRooms
      )
        rejectWrite(409, "Too many joined conversations");
      socket.join(room);
      return {
        message: "Conversation joined",
        data: {
          conversationId: conversation.id,
          otherParticipantId: other,
          online,
        },
      };
    });

    on("conversation:leave", "room", async (payload) => {
      const id = roomInput(payload).toLowerCase();
      await clearTyping(socket, id);
      socket.leave(conversationRoom(id));
      return { message: "Conversation left", data: { conversationId: id } };
    });

    on("message:send", "send", async (payload, user) => {
      const input = messageInput(payload, true);
      const result = await sendChatMessage(input.conversationId, input, user);
      if (result.created) {
        await chat.message(result);
        await notifications?.publish(result.notices);
      }
      return {
        message: result.created ? "Message sent" : "Message already saved",
        data: { message: result.message.toView() },
      };
    });

    on("message:read", "read", async (payload, user) => {
      const input = readInput(payload, true);
      const result = await markChatRead(
        input.conversationId,
        input.lastReadMessageId,
        user,
      );
      if (result.modifiedCount) await chat.read(result);
      return { message: "Read status updated", data: result.data };
    });

    function typingHandler(active) {
      return async (payload, user) => {
        const conversation = await findConversation(
          roomInput(payload),
          user.id,
        );
        if (!socket.rooms.has(conversationRoom(conversation.id)))
          rejectWrite(403, "Join the conversation first");
        await requireCommunication(conversation);
        if (!(await authenticatedSocketUser(socket)))
          rejectWrite(401, "Authentication required");
        if (active) await setTyping(socket, conversation);
        else await clearTyping(socket, conversation.id);
        return {
          message: active ? "Typing started" : "Typing stopped",
          data: { conversationId: conversation.id },
        };
      };
    }
    on("typing:start", "typing", typingHandler(true));
    on("typing:stop", "typing", typingHandler(false));

    socket.on("disconnect", () => {
      clearTimeout(expiryTimer);
      for (const id of typing.get(socket.id)?.keys() ?? [])
        void clearTyping(socket, id);
      if (!userSockets(userId).length) void announcePresence(userId, false);
    });
    enforceExpiry();
  });
  return chat;
}
