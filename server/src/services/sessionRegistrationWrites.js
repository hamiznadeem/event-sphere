import { notificationTypes as types } from "../constants/notificationTypes.js";
import { saveNotices } from "./notificationService.js";
import { eventRegistrationStatus as registrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import EventRegistration from "../models/EventRegistration.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import Session from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import { sessionOverlap } from "../utils/scheduleDates.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";
import {
  activeRegistration,
  lockAttendee,
  lockRegistrationExpo,
} from "./eventRegistrationWrites.js";

export function countSessionSeats(sessionId, dbSession = null) {
  return SessionRegistration.countDocuments({
    session: sessionId,
    ...activeRegistration,
  }).session(dbSession);
}

async function requireNoOverlap(attendee, current, dbSession, now) {
  const booked = await SessionRegistration.distinct("session", {
    attendee,
    ...activeRegistration,
  }).session(dbSession);
  if (!booked.length) return;
  const expoIds = await Session.distinct("expo", {
    _id: { $in: booked },
    status: sessionStatus.PUBLISHED,
    ...sessionOverlap(current.startTime, current.endTime),
  }).session(dbSession);
  if (
    expoIds.length &&
    (await Expo.exists({
      _id: { $in: expoIds },
      ...publicExpoFilter(now),
    }).session(dbSession))
  )
    rejectWrite(
      409,
      "You are already registered for another session during this time",
    );
}

export async function registerForSession(sessionId, user) {
  try {
    return await applicationTransaction(async (dbSession) => {
      const session = await Session.findById(sessionId).session(dbSession);
      if (!session) rejectWrite(404, "Session not found");
      const expo = await lockRegistrationExpo(session.expo, dbSession);
      await lockAttendee(user, dbSession);
      const now = new Date();
      if (
        expo.status !== expoStatus.PUBLISHED ||
        expo.endDate <= now ||
        session.status !== sessionStatus.PUBLISHED ||
        session.startTime <= now
      )
        rejectWrite(
          409,
          "Only future published sessions in a public expo accept registrations",
        );
      if (!session.registrationRequired)
        rejectWrite(409, "This session does not require registration");

      const parent = await EventRegistration.findOne({
        expo: expo.id,
        attendee: user.id,
        ...activeRegistration,
      }).session(dbSession);
      if (!parent)
        rejectWrite(409, "An active registration for this expo is required");
      if (
        await SessionRegistration.exists({
          session: session.id,
          attendee: user.id,
          ...activeRegistration,
        }).session(dbSession)
      )
        rejectWrite(
          409,
          "You already have an active registration for this session",
        );
      if ((await countSessionSeats(session.id, dbSession)) >= session.capacity)
        rejectWrite(409, "This session has reached capacity");
      await requireNoOverlap(user.id, session, dbSession, now);

      const [created] = await SessionRegistration.create(
        [
          {
            session: session.id,
            expo: expo.id,
            attendee: user.id,
            eventRegistration: parent.id,
          },
        ],
        { session: dbSession },
      );
      const notices = await saveNotices(
        [user.id],
        types.SESSION_REGISTRATION_CONFIRMED,
        {
          expo: expo.id,
          relatedType: "sessionRegistration",
          relatedId: created.id,
        },
        dbSession,
      );
      return { registration: created, notices };
    });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(
        409,
        "You already have an active registration for this session",
      );
    throw error;
  }
}

export function cancelBooking(registrationId, user, reason, admin) {
  return applicationTransaction(async (dbSession) => {
    const filter = {
      _id: registrationId,
      ...(admin ? {} : { attendee: user.id }),
    };
    const registration =
      await SessionRegistration.findOne(filter).session(dbSession);
    if (!registration) rejectWrite(404, "Session registration not found");
    const expo = await lockRegistrationExpo(
      registration.expo,
      dbSession,
      admin ? user.id : null,
    );
    if (!admin) await lockAttendee(user, dbSession);
    const session = await Session.findById(registration.session).session(
      dbSession,
    );
    const now = new Date();
    if (
      expo.status !== expoStatus.PUBLISHED ||
      session?.status !== sessionStatus.PUBLISHED ||
      session.startTime <= now
    )
      rejectWrite(
        409,
        "Registrations can only be cancelled before a published session starts",
      );
    const updated = await SessionRegistration.findOneAndUpdate(
      { ...filter, ...activeRegistration },
      {
        $set: {
          status: registrationStatus.CANCELLED,
          cancelledBy: user.id,
          cancelledAt: now,
          ...(reason ? { cancellationReason: reason } : {}),
        },
      },
      { returnDocument: "after", session: dbSession, runValidators: true },
    );
    if (!updated) rejectWrite(409, "This registration is already cancelled");
    const notices = await saveNotices(
      [updated.attendee],
      types.SESSION_REGISTRATION_CANCELLED,
      {
        expo: expo.id,
        sender: user.id,
        relatedType: "sessionRegistration",
        relatedId: updated.id,
      },
      dbSession,
    );
    return { registration: updated, notices };
  });
}
