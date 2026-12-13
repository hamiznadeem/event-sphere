import { applicationStatus } from "../constants/applicationStatus.js";
import { boothStatus, reservationStatus } from "../constants/boothStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import AnalyticsEvent, {
  analyticsEventType,
  viewRetentionDays,
} from "../models/AnalyticsEvent.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import EventRegistration from "../models/EventRegistration.js";
import ExpoApplication from "../models/ExpoApplication.js";
import FloorPlan from "../models/FloorPlan.js";
import User from "../models/User.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";
import {
  activeRegistration,
  lockAttendee,
  lockRegistrationExpo,
} from "./eventRegistrationWrites.js";

export async function setAnalyticsConsent(user, allowed) {
  return applicationTransaction(async (session) => {
    await lockAttendee(user, session);
    await User.updateOne(
      { _id: user.id },
      { $set: { analyticsConsent: allowed } },
      { session },
    );
    if (allowed) return [];
    const expos = await AnalyticsEvent.distinct("expo", {
      user: user.id,
    }).session(session);
    await AnalyticsEvent.deleteMany({ user: user.id }, { session });
    return expos;
  });
}

async function boothHolder(booth, session) {
  if (booth.status !== boothStatus.ALLOCATED || !booth.currentReservation)
    return null;
  const reservation = await BoothReservation.findOne({
    _id: booth.currentReservation,
    expo: booth.expo,
    booth: booth.id,
    floorPlan: booth.floorPlan,
    status: reservationStatus.APPROVED,
  })
    .select("application exhibitor")
    .session(session);
  if (!reservation) return null;
  const approved = await ExpoApplication.exists({
    _id: reservation.application,
    expo: booth.expo,
    exhibitor: reservation.exhibitor,
    status: applicationStatus.APPROVED,
  }).session(session);
  return approved ? reservation : null;
}

export async function recordBoothView(user, { expoId, boothId }) {
  return applicationTransaction(async (session) => {
    const expo = await lockRegistrationExpo(expoId, session);
    const now = new Date();
    if (expo.status !== expoStatus.PUBLISHED || expo.endDate <= now)
      rejectWrite(404, "Expo not found");
    const booth = await Booth.findOne({ _id: boothId, expo: expo.id }).session(
      session,
    );
    if (
      !booth ||
      !(await FloorPlan.exists({
        _id: booth.floorPlan,
        expo: expo.id,
        isPublished: true,
      }).session(session))
    )
      rejectWrite(404, "Public booth not found");
    if (
      !(await EventRegistration.exists({
        expo: expo.id,
        attendee: user.id,
        ...activeRegistration,
      }).session(session))
    )
      rejectWrite(403, "An active Expo registration is required");

    // Consent withdrawal and deactivation update this same User document.
    await lockAttendee(user, session);
    if (
      !(await User.exists({ _id: user.id, analyticsConsent: true }).session(
        session,
      ))
    )
      rejectWrite(403, "Analytics consent is required");

    const bucketDay = new Date(now);
    bucketDay.setUTCHours(0, 0, 0, 0);
    const filter = { user: user.id, booth: booth.id, bucketDay };
    const holder = await boothHolder(booth, session);
    const result = await AnalyticsEvent.updateOne(
      filter,
      {
        $setOnInsert: {
          ...filter,
          expo: expo.id,
          floorPlan: booth.floorPlan,
          exhibitor: holder?.exhibitor ?? null,
          reservation: holder?.id ?? null,
          eventType: analyticsEventType,
          createdAt: now,
          expiresAt: new Date(now.getTime() + viewRetentionDays * 86_400_000),
        },
      },
      { upsert: true, runValidators: true, session },
    );
    return Boolean(result.upsertedCount);
  });
}
