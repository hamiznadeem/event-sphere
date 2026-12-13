import cookieParser from "cookie-parser";
import {
  getSessionClaims,
  getSessionUser,
} from "../middleware/authMiddleware.js";

const parseCookies = cookieParser();

export async function currentSocketUser(socket) {
  const claims = getSessionClaims(socket.request);
  if (!claims) return null;
  const user = await getSessionUser(socket.request, claims);
  if (!user) return null;
  return {
    id: user.id,
    role: user.role,
    tokenVersion: user.tokenVersion,
    expiresAt: claims.exp * 1000,
  };
}

export async function authenticatedSocketUser(socket) {
  if (!socket.connected) return null;
  const user = await currentSocketUser(socket);
  if (!user || user.expiresAt <= Date.now()) {
    socket.disconnect(true);
    return null;
  }
  return socket.connected ? user : null;
}

export async function socketAuth(socket, next) {
  try {
    await new Promise((resolve, reject) => {
      parseCookies(socket.request, {}, (error) =>
        error ? reject(error) : resolve(),
      );
    });
    const user = await currentSocketUser(socket);
    if (!user) return next(new Error("Authentication required"));
    socket.data.userId = user.id;
    socket.data.expiresAt = user.expiresAt;
    return next();
  } catch {
    return next(new Error("Authentication required"));
  }
}
