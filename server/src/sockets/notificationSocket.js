import Booth from "../models/Booth.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import FloorPlan from "../models/FloorPlan.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { limitChat } from "../services/chatLimits.js";
import { notificationCount } from "../services/notificationService.js";
import { authenticatedSocketUser } from "./socketAuth.js";

const expoRoom = (id) => "expo:" + id;
const publicEvents = new Set([
  "expo:updated",
  "expo:cancelled",
  "schedule:updated",
  "session:updated",
  "session:cancelled",
  "booth:updated",
]);

export function configureNotifications(io) {
  const registry = io.of("/");

  function roomSockets(room) {
    const ids = registry.adapter.rooms.get(room) ?? [];
    return [...ids].map((id) => registry.sockets.get(id)).filter(Boolean);
  }

  io.on("connection", (socket) => {
    const subscribed = new Set();

    async function subscription(join, payload, ack) {
      if (typeof ack !== "function") return;
      try {
        limitChat(socket.data.userId, "subscription");
        const user = await authenticatedSocketUser(socket);
        if (!user) rejectWrite(401, "Authentication required");
        if (
          !payload ||
          Object.keys(payload).length !== 1 ||
          typeof payload.expoId !== "string" ||
          !/^[0-9a-f]{24}$/i.test(payload.expoId)
        ) {
          rejectWrite(400, "Provide a valid expoId");
        }
        const expoId = payload.expoId.toLowerCase();
        const room = expoRoom(expoId);
        if (join) {
          if (!(await Expo.exists({ _id: expoId, ...publicExpoFilter() }))) {
            rejectWrite(404, "Expo not found");
          }
          if (!socket.connected || user.expiresAt <= Date.now())
            rejectWrite(401, "Authentication required");
          if (subscribed.size >= 20 && !subscribed.has(expoId)) {
            rejectWrite(429, "Too many Expo subscriptions");
          }
          subscribed.add(expoId);
          await socket.join(room);
          if (!(await Expo.exists({ _id: expoId, ...publicExpoFilter() }))) {
            subscribed.delete(expoId);
            await socket.leave(room);
            rejectWrite(404, "Expo not found");
          }
        } else {
          subscribed.delete(expoId);
          await socket.leave(room);
        }
        ack({
          success: true,
          message: join ? "Expo subscribed" : "Expo unsubscribed",
          data: { expoId },
        });
      } catch (error) {
        ack({
          success: false,
          status: error.status ?? 500,
          message: error.publicMessage ?? "Could not update Expo subscription",
        });
      }
    }

    socket.on("expo:subscribe", (payload, ack) =>
      subscription(true, payload, ack),
    );
    socket.on("expo:unsubscribe", (payload, ack) =>
      subscription(false, payload, ack),
    );
    socket.data.expoSubscriptions = subscribed;
  });

  async function personal(userId, event, payload, notices = []) {
    try {
      const sockets = roomSockets("user:" + userId);
      if (!sockets.length) return;
      const unreadCount = await notificationCount(userId);
      for (const socket of sockets) {
        if (!(await authenticatedSocketUser(socket))) continue;
        for (const notice of notices)
          socket.emit("notification:new", { notification: notice.toView() });
        if (event) socket.emit(event, payload);
        socket.emit("notification:unread-count", { unreadCount });
      }
    } catch {
      // The inbox stays available if the realtime update fails.
      console.error("Could not deliver a notification update.");
    }
  }

  return {
    async publish(notices) {
      const byUser = new Map();
      for (const notice of notices) {
        const id = String(notice.recipient);
        if (!byUser.has(id)) byUser.set(id, []);
        byUser.get(id).push(notice);
      }
      for (const [id, records] of byUser)
        await personal(id, null, null, records);
    },
    sync: personal,
    async live({
      event,
      expoId,
      changeType,
      sessionId,
      floorPlanId,
      boothId,
      invalidate,
      floorInvalidation,
    }) {
      try {
        if (!publicEvents.has(event)) return;
        expoId = String(expoId);
        const room = expoRoom(expoId);
        const sockets = roomSockets(room);
        if (!sockets.length) return;
        const visible = await Expo.exists({
          _id: expoId,
          ...publicExpoFilter(),
        });
        if ((!visible && !invalidate) || (visible && invalidate)) return;

        const payload = { expoId, changeType, updatedAt: new Date() };
        if (sessionId) payload.sessionId = String(sessionId);
        if (floorPlanId) {
          const floor = await FloorPlan.exists({
            _id: floorPlanId,
            expo: expoId,
            isPublished: true,
          });
          if ((!floor && !floorInvalidation) || (floor && floorInvalidation))
            return;
          payload.floorPlanId = String(floorPlanId);
        }
        if (boothId) {
          const booth = await Booth.findOne({
            _id: boothId,
            expo: expoId,
            floorPlan: floorPlanId,
          })
            .select("status")
            .lean();
          payload.boothId = String(boothId);
          if (booth) payload.status = booth.status;
        }
        for (const socket of sockets) {
          if ((await authenticatedSocketUser(socket)) && socket.rooms.has(room))
            socket.emit(event, payload);
          if (invalidate) {
            socket.data.expoSubscriptions.delete(expoId);
            await socket.leave(room);
          }
        }
      } catch {
        console.error("Could not deliver an Expo live update.");
      }
    },
  };
}
