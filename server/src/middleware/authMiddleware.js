import { authConfig } from "../config/auth.js";
import User from "../models/User.js";
import { verifyToken } from "../utils/generateToken.js";

export function requireClientOrigin(req, res, next) {
  const origin = req.get("Origin");
  if (
    ["GET", "HEAD", "OPTIONS"].includes(req.method) ||
    (origin && origin === process.env.CLIENT_URL)
  ) {
    return next();
  }

  return res
    .status(403)
    .json({ success: false, message: "Origin is not allowed" });
}

export function getSessionClaims(req) {
  const token = req.cookies?.[authConfig.cookieName];
  let payload;

  try {
    if (token) payload = verifyToken(token);
  } catch {
    // Invalid and expired tokens use the same response as a missing cookie.
  }

  if (
    !payload ||
    typeof payload.sub !== "string" ||
    !/^[a-f\d]{24}$/i.test(payload.sub) ||
    !Number.isSafeInteger(payload.tokenVersion) ||
    !Number.isSafeInteger(payload.exp)
  ) {
    return null;
  }

  return payload;
}

export async function getSessionUser(req, payload = getSessionClaims(req)) {
  if (!payload) return null;
  return User.findOne({
    _id: payload.sub,
    isActive: true,
    tokenVersion: payload.tokenVersion,
  });
}

export async function protect(req, res, next) {
  const user = await getSessionUser(req);
  if (!user) {
    return res
      .status(401)
      .json({ success: false, message: "Authentication required" });
  }

  req.user = user;
  return next();
}
