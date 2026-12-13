import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { authConfig } from "../config/auth.js";
import { expoStatus } from "../constants/expoStatus.js";
import { roles } from "../constants/roles.js";
import User from "../models/User.js";
import EventRegistration from "../models/EventRegistration.js";
import {
  activeRegistration,
  lockRegistrationExpo,
} from "./eventRegistrationWrites.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";

// A separate signing context makes passes stable for legacy records too.
const passKey = createHmac("sha256", authConfig.secret)
  .update("eventsphere/entry-pass/v1")
  .digest();

export function passNumber(id, expoId) {
  const tag = createHmac("sha256", passKey)
    .update(`${expoId}:${id}`)
    .digest("hex")
    .slice(0, 16);
  return `ES-${id}-${tag}`.toUpperCase();
}

export function checkIn(expoId, number, adminId) {
  const id = number.split("-")[1].toLowerCase();
  return applicationTransaction(async (session) => {
    const expo = await lockRegistrationExpo(expoId, session);
    if (!expo.createdBy.equals(adminId))
      rejectWrite(403, "Only the Expo creator can check in attendees.");
    if (
      !timingSafeEqual(
        Buffer.from(number.toUpperCase()),
        Buffer.from(passNumber(id, expo.id)),
      )
    )
      rejectWrite(400, "This pass is invalid or belongs to another Expo.");
    const now = new Date();
    if (
      expo.status !== expoStatus.PUBLISHED ||
      now < expo.startDate ||
      now >= expo.endDate
    )
      rejectWrite(
        409,
        "Check-in is available only while this Expo is running.",
      );
    const record = await EventRegistration.findOneAndUpdate(
      { _id: id, expo: expo.id, ...activeRegistration, checkedInAt: null },
      { $set: { checkedInAt: now, checkedInBy: adminId } },
      { session, returnDocument: "after", runValidators: true },
    );
    if (!record)
      rejectWrite(
        409,
        "This pass has already been used or is no longer active.",
      );
    // A concurrent account deactivation must conflict with admission.
    const user = await User.findOneAndUpdate(
      { _id: record.attendee, role: roles.ATTENDEE, isActive: true },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    ).select("name email");
    if (!user) rejectWrite(409, "This attendee account is inactive.");
    await record.populate({
      path: "attendee",
      select: "name email",
      options: { session },
    });
    await record.populate({
      path: "expo",
      select: "title city venue status startDate endDate timezone",
      options: { session },
    });
    return record;
  });
}
