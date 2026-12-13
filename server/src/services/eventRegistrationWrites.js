import { notificationTypes as types } from "../constants/notificationTypes.js";
import { saveNotices } from "./notificationService.js";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { roles } from "../constants/roles.js";
import EventRegistration from "../models/EventRegistration.js";
import Expo from "../models/Expo.js";
import SessionRegistration from "../models/SessionRegistration.js";
import User from "../models/User.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";

export const activeRegistration = {
  status: eventRegistrationStatus.REGISTERED,
};

export function remainingSlots(capacity, active) {
  return capacity === null ? null : Math.max(0, capacity - active);
}

export function registrationClosedReason(expo, now) {
  if (expo.status !== expoStatus.PUBLISHED)
    return "Only published expos accept registrations";
  if (expo.startDate <= now || expo.endDate <= now)
    return "Registration closes when the expo starts";
  if (expo.registrationDeadline && expo.registrationDeadline <= now)
    return "The registration deadline has passed";
  if (!expo.attendeeRegistrationOpen) return "Attendee registration is closed";
  return null;
}

export function countActiveRegistrations(expoId, session = null) {
  return EventRegistration.countDocuments({
    expo: expoId,
    ...activeRegistration,
  }).session(session);
}

export async function lockRegistrationExpo(expoId, session, adminId) {
  const expo = await Expo.findById(expoId).session(session);
  if (!expo) rejectWrite(404, "Expo not found");
  if (adminId && !expo.createdBy.equals(adminId))
    rejectWrite(403, "Only the expo creator can cancel this registration");
  // Expo lifecycle, settings and other registrations coordinate through this record.
  await Expo.updateOne(
    { _id: expo.id },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  );
  return expo;
}

export async function lockAttendee(user, session) {
  // Deactivation writes this same User document and rotates its token version.
  const { matchedCount } = await User.updateOne(
    {
      _id: user.id,
      role: roles.ATTENDEE,
      isActive: true,
      tokenVersion: user.tokenVersion,
    },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  );
  if (!matchedCount) rejectWrite(401, "Authentication required");
}

export async function registerAttendee(expoId, user, visit) {
  try {
    return await applicationTransaction(async (session) => {
      const expo = await lockRegistrationExpo(expoId, session);
      await lockAttendee(user, session);
      const closed = registrationClosedReason(expo, new Date());
      if (closed) rejectWrite(409, closed);
      if (
        await EventRegistration.exists({
          expo: expoId,
          attendee: user.id,
          ...activeRegistration,
        }).session(session)
      )
        rejectWrite(
          409,
          "You already have an active registration for this expo",
        );
      if (
        expo.attendeeCapacity !== null &&
        (await countActiveRegistrations(expo.id, session)) >=
          expo.attendeeCapacity
      )
        rejectWrite(409, "This expo has reached its attendee capacity");

      const [registration] = await EventRegistration.create(
        [{ expo: expo.id, attendee: user.id, visit }],
        { session },
      );
      const notices = await saveNotices(
        [user.id],
        types.EVENT_REGISTRATION_CONFIRMED,
        {
          expo: expo.id,
          relatedType: "eventRegistration",
          relatedId: registration.id,
        },
        session,
      );
      return { registration, notices, expo };
    });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(409, "You already have an active registration for this expo");
    throw error;
  }
}

export function cancelEventRegistration(id, user, reason, admin) {
  return applicationTransaction(async (session) => {
    const filter = { _id: id, ...(admin ? {} : { attendee: user.id }) };
    const registration =
      await EventRegistration.findOne(filter).session(session);
    if (!registration) rejectWrite(404, "Registration not found");
    const expo = await lockRegistrationExpo(
      registration.expo,
      session,
      admin ? user.id : null,
    );
    if (!admin) await lockAttendee(user, session);
    const now = new Date();
    if (
      registration.checkedInAt ||
      expo.status !== expoStatus.PUBLISHED ||
      expo.startDate <= now
    )
      rejectWrite(
        409,
        "Registrations can only be cancelled before a published expo starts",
      );

    const updated = await EventRegistration.findOneAndUpdate(
      { ...filter, ...activeRegistration },
      {
        $set: {
          status: eventRegistrationStatus.CANCELLED,
          cancelledAt: now,
          cancelledBy: user.id,
          ...(reason ? { cancellationReason: reason } : {}),
        },
      },
      { returnDocument: "after", session, runValidators: true },
    );
    if (!updated) rejectWrite(409, "This registration is already cancelled");
    await SessionRegistration.cancelActive(
      { eventRegistration: updated.id },
      user.id,
      now,
      "Expo registration cancelled",
      session,
    );
    const notices = await saveNotices(
      [updated.attendee],
      types.EVENT_REGISTRATION_CANCELLED,
      {
        expo: expo.id,
        sender: user.id,
        relatedType: "eventRegistration",
        relatedId: updated.id,
      },
      session,
    );
    return { registration: updated, notices };
  });
}
