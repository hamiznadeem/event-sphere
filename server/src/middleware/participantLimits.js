import { rateLimit } from "express-rate-limit";

export function participantLimit(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Try again later." },
  });
}
