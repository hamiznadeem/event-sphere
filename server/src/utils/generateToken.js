import jwt from "jsonwebtoken";
import { authConfig } from "../config/auth.js";

export function generateToken(user) {
  return jwt.sign({ tokenVersion: user.tokenVersion }, authConfig.secret, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: authConfig.lifetime,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, authConfig.secret, { algorithms: ["HS256"] });
}
