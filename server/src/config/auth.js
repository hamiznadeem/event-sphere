import { Buffer } from "node:buffer";

const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret.trim(), "utf8") < 32) {
  throw new Error("JWT_SECRET must contain at least 32 bytes.");
}

if (
  process.env.NODE_ENV === "production" &&
  (new Set(secret.trim()).size < 8 ||
    /^(?:change|replace)[-_ ]*me|^your[-_ ]*jwt[-_ ]*secret/i.test(
      secret.trim(),
    ))
) {
  throw new Error("JWT_SECRET must be generated securely for production.");
}

const units = { s: 1, m: 60, h: 3600, d: 86400 };
const duration = process.env.JWT_EXPIRES_IN || "1d";
const match = /^([1-9]\d*)([smhd])$/.exec(duration);
const lifetime = match ? Number(match[1]) * units[match[2]] : 0;

if (!lifetime || !Number.isSafeInteger(lifetime * 1000)) {
  throw new Error(
    "JWT_EXPIRES_IN must be a positive duration such as 2h or 1d.",
  );
}

const cookieDays = process.env.COOKIE_EXPIRES_IN_DAYS;
if (cookieDays && Math.round(Number(cookieDays) * 86400) !== lifetime) {
  throw new Error(
    "COOKIE_EXPIRES_IN_DAYS must match JWT_EXPIRES_IN or be unset.",
  );
}

const cookieName = process.env.COOKIE_NAME || "eventsphere_token";
if (!/^[a-zA-Z0-9_-]+$/.test(cookieName)) {
  throw new Error(
    "COOKIE_NAME may contain only letters, numbers, underscores, and hyphens.",
  );
}

export const authConfig = {
  secret,
  lifetime,
  cookieName,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  },
};
