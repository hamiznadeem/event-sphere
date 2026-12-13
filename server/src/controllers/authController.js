import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { authConfig } from "../config/auth.js";
import User from "../models/User.js";
import {
  passwordResetEmailAvailable,
  sendPasswordResetEmail,
} from "../services/emailService.js";
import { generateToken } from "../utils/generateToken.js";

const { cookieName, cookieOptions, lifetime } = authConfig;
const RESET_TOKEN_LIFETIME = 15 * 60 * 1000;

export async function register(req, res) {
  const { name, email, password, role } = req.body;

  try {
    const user = await User.create({ name, email, password, role });
    return res.status(201).json({
      success: true,
      message: "Registration successful",
      data: { user: user.toPublic() },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account already uses this email",
      });
    }
    throw error;
  }
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  const invalidCredentials = {
    success: false,
    message: "Invalid email or password",
  };

  // Do bcrypt work for an unknown email too, so this path does not respond immediately.
  if (!user) {
    await User.hashPassword(password);
    return res.status(401).json(invalidCredentials);
  }

  const passwordMatches = await bcrypt.compare(password, user.password);
  if (!passwordMatches || !user.isActive) {
    return res.status(401).json(invalidCredentials);
  }

  const signedInUser = await User.findOneAndUpdate(
    { _id: user.id, isActive: true, tokenVersion: user.tokenVersion },
    { $set: { lastLogin: new Date() } },
    { returnDocument: "after" },
  );

  if (!signedInUser) {
    return res.status(401).json(invalidCredentials);
  }

  res.cookie(cookieName, generateToken(signedInUser), {
    ...cookieOptions,
    maxAge: lifetime * 1000,
  });
  return res.json({
    success: true,
    message: "Login successful",
    data: { user: signedInUser.toPublic() },
  });
}

export function getMe(req, res) {
  return res.json({
    success: true,
    message: "Account retrieved",
    data: { user: req.user.toPublic() },
  });
}

export function logout(req, res) {
  req.app.locals.chat?.disconnectUser(req.user.id, req.cookies?.[cookieName]);
  res.clearCookie(cookieName, cookieOptions);
  return res.json({ success: true, message: "Logout successful", data: {} });
}

function hashResetToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function sendResetLink(email) {
  if (!passwordResetEmailAvailable()) return;

  const token = randomBytes(32).toString("hex");
  const digest = hashResetToken(token);
  const user = await User.findOneAndUpdate(
    { email, isActive: true },
    {
      $set: {
        passwordResetToken: digest,
        passwordResetExpires: new Date(Date.now() + RESET_TOKEN_LIFETIME),
      },
    },
  );

  if (!user) return;

  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (error) {
    await User.updateOne(
      { _id: user.id, passwordResetToken: digest },
      { $unset: { passwordResetToken: "", passwordResetExpires: "" } },
    );
    throw error;
  }
}

export function forgotPassword(req, res) {
  const { email } = req.body;
  res.status(202).json({
    success: true,
    message:
      "If an active account matches this email, a password reset link will be sent",
    data: {},
  });

  // Finish lookup and email after the response so mail delivery cannot reveal an account.
  void sendResetLink(email).catch(() => {
    console.error("Could not send an EventSphere password reset email.");
  });
}

async function passwordUpdate(newPassword) {
  const password = await User.hashPassword(newPassword);

  return {
    $set: { password, passwordChangedAt: new Date() },
    $inc: { tokenVersion: 1 },
    $unset: { passwordResetToken: "", passwordResetExpires: "" },
  };
}

export async function resetPassword(req, res) {
  const { token, password } = req.body;
  const filter = { passwordResetToken: hashResetToken(token), isActive: true };
  const user = await User.exists({
    ...filter,
    passwordResetExpires: { $gt: new Date() },
  });

  if (!user) {
    return res
      .status(400)
      .json({ success: false, message: "Reset token is invalid or expired" });
  }

  const update = await passwordUpdate(password);
  // Match the digest and expiry again in the write. Only one request can consume the token.
  const result = await User.updateOne(
    { ...filter, _id: user._id, passwordResetExpires: { $gt: new Date() } },
    update,
  );

  if (!result.modifiedCount) {
    return res
      .status(400)
      .json({ success: false, message: "Reset token is invalid or expired" });
  }

  req.app.locals.chat?.disconnectUser(String(user._id));
  return res.json({
    success: true,
    message: "Password reset successful",
    data: {},
  });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const filter = {
    _id: req.user.id,
    isActive: true,
    tokenVersion: req.user.tokenVersion,
  };
  const user = await User.findOne(filter).select("+password");

  if (!user) {
    return res
      .status(401)
      .json({ success: false, message: "Authentication required" });
  }

  if (!(await bcrypt.compare(currentPassword, user.password))) {
    return res
      .status(400)
      .json({ success: false, message: "Current password is incorrect" });
  }

  if (currentPassword === newPassword) {
    return res
      .status(400)
      .json({ success: false, message: "Choose a different password" });
  }

  const update = await passwordUpdate(newPassword);
  const result = await User.updateOne(filter, update);
  if (!result.modifiedCount) {
    return res
      .status(401)
      .json({ success: false, message: "Authentication required" });
  }

  req.app.locals.chat?.disconnectUser(req.user.id);
  res.clearCookie(cookieName, cookieOptions);
  return res.json({
    success: true,
    message: "Password changed. Log in again.",
    data: {},
  });
}
