import { roles } from "../constants/roles.js";
import Expo from "../models/Expo.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { limitChat } from "../services/chatLimits.js";
import { authenticatedSocketUser } from "./socketAuth.js";

const room = (id) => "analytics:" + id;

export function configureAnalytics(io) {
  const registry = io.of("/");
  io.on("connection", (socket) => {
    async function subscribe(join, payload, ack) {
      if (typeof ack !== "function") return;
      try {
        limitChat(socket.data.userId, "analytics");
        const user = await authenticatedSocketUser(socket);
        if (!user) rejectWrite(401, "Authentication required");
        if (user.role !== roles.ADMIN)
          rejectWrite(403, "Organizer access is required");
        if (
          !payload ||
          typeof payload !== "object" ||
          Array.isArray(payload) ||
          Object.keys(payload).length !== 1 ||
          typeof payload.expoId !== "string" ||
          !/^[0-9a-f]{24}$/i.test(payload.expoId)
        )
          rejectWrite(400, "Provide a valid expoId");
        const expoId = payload.expoId.toLowerCase();
        if (join) {
          if (!(await Expo.exists({ _id: expoId, createdBy: user.id })))
            rejectWrite(404, "Expo analytics not found");
          if (!socket.connected || user.expiresAt <= Date.now())
            rejectWrite(401, "Authentication required");
          const joined = [...socket.rooms].filter((name) =>
            name.startsWith("analytics:"),
          );
          if (!socket.rooms.has(room(expoId)) && joined.length >= 20)
            rejectWrite(429, "Too many analytics subscriptions");
          await socket.join(room(expoId));
        } else await socket.leave(room(expoId));
        ack({
          success: true,
          message: join ? "Analytics subscribed" : "Analytics unsubscribed",
          data: { expoId },
        });
      } catch (error) {
        ack({
          success: false,
          status: error.status ?? 500,
          message:
            error.publicMessage ?? "Could not update analytics subscription",
        });
      }
    }
    socket.on("analytics:subscribe", (payload, ack) =>
      subscribe(true, payload, ack),
    );
    socket.on("analytics:unsubscribe", (payload, ack) =>
      subscribe(false, payload, ack),
    );
  });

  return {
    async changed(expoIds) {
      try {
        for (const expoId of new Set(expoIds.filter(Boolean).map(String))) {
          const members = registry.adapter.rooms.get(room(expoId));
          if (!members?.size) continue;
          const expo = await Expo.findById(expoId).select("createdBy").lean();
          for (const socketId of members) {
            const socket = registry.sockets.get(socketId);
            if (!socket) continue;
            const user = await authenticatedSocketUser(socket);
            if (
              !user ||
              user.role !== roles.ADMIN ||
              !expo?.createdBy.equals(user.id)
            ) {
              await socket.leave(room(expoId));
            } else if (socket.rooms.has(room(expoId))) {
              socket.emit("analytics:updated", {
                expoId,
                updatedAt: new Date(),
              });
            }
          }
        }
      } catch {
        console.error("Could not deliver an analytics refresh.");
      }
    },
  };
}
