import { Server } from "socket.io";
import { configureAnalytics } from "./analyticsSocket.js";
import { configureChat } from "./chatSocket.js";
import { configureNotifications } from "./notificationSocket.js";
import { socketAuth } from "./socketAuth.js";

export function attachSocketServer(server, app) {
  const origin = process.env.CLIENT_URL;
  const io = new Server(server, {
    serveClient: false,
    maxHttpBufferSize: 16_384,
    cors: { origin, credentials: true },
    allowRequest: (req, done) =>
      done(null, Boolean(origin && req.headers.origin === origin)),
  });
  io.use(socketAuth);
  app.locals.notifications = configureNotifications(io);
  app.locals.chat = configureChat(io, app.locals.notifications);
  app.locals.analytics = configureAnalytics(io);
  return io;
}
