import { notificationTypes as types } from "../constants/notificationTypes.js";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import Bookmark from "../models/Bookmark.js";
import Feedback from "../models/Feedback.js";
import User from "../models/User.js";
import {
  publishNotices,
  saveNotices,
} from "../services/notificationService.js";
import { expoStatus } from "../constants/expoStatus.js";
import {
  maxSessionsPerExpo,
  sessionStatus,
} from "../constants/sessionStatus.js";
import Session from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import { countSessionSeats } from "../services/sessionRegistrationWrites.js";
import {
  lockScheduleExpo,
  requireOpenSchedule,
  validateSessionSchedule,
} from "../services/scheduleWrites.js";
import {
  basicExpoFields,
  basicFloorFields,
  expoSummary,
  listLayoutRecords,
  literalSearch,
} from "../utils/layoutQueries.js";
import { sessionFields, sessionSorts } from "../validators/sessionValidator.js";

export function populateSession(query, admin = false) {
  query.populate({
    path: "speakers",
    select:
      "name designation organization biography expertise profileImage website linkedin isActive",
    retainNullValues: false,
  });
  query.populate({
    path: "floorPlan",
    select: basicFloorFields,
    ...(admin ? {} : { match: { isPublished: true } }),
  });
  if (admin) query.populate("expo", basicExpoFields);
  return query;
}

export function sessionSearch(filter, { search, sessionType, speakerId }) {
  const match = literalSearch(search);
  if (match)
    filter.$or = [{ title: match }, { description: match }, { venue: match }];
  if (sessionType) filter.sessionType = sessionType;
  if (speakerId) filter.speakers = speakerId;
  return filter;
}

function editedFields(body = {}) {
  const fields = Object.fromEntries(
    sessionFields
      .filter((key) => Object.hasOwn(body, key))
      .map((key) => [key, body[key]]),
  );
  if (Object.hasOwn(fields, "floorPlanId")) {
    fields.floorPlan = fields.floorPlanId;
    delete fields.floorPlanId;
  }
  return fields;
}

export function adminSession(session, now) {
  return {
    ...session.toView(true, now),
    expoDetails: expoSummary(session.expo),
  };
}

function respond(res, session, message, status = 200) {
  return res
    .status(status)
    .json({ success: true, message, data: { session: session.toView(true) } });
}

export async function createSession(req, res) {
  const session = await applicationTransaction(async (dbSession) => {
    const expo = await lockScheduleExpo(
      req.body.expoId,
      req.user.id,
      dbSession,
    );
    const now = new Date();
    requireOpenSchedule(expo, now);
    const current = new Session({
      ...editedFields(req.body),
      expo: expo.id,
      speakers: req.body.speakerIds,
      createdBy: req.user.id,
    });
    if (current.startTime < now)
      rejectWrite(409, "New sessions cannot start in the past");
    if (
      (await Session.countDocuments({ expo: expo.id }).session(dbSession)) >=
      maxSessionsPerExpo
    )
      rejectWrite(409, "This expo already has the maximum of 300 sessions");
    await validateSessionSchedule(current, expo, dbSession);
    return current.save({ session: dbSession });
  });
  await req.app.locals.analytics?.changed([session.expo]);
  return respond(res, session, "Session created", 201);
}

export async function getSessions(req, res) {
  const { expoId, floorPlanId, status, fromDate, toDate, sort } = req.query;
  const filter = sessionSearch({}, req.query);
  if (expoId) filter.expo = expoId;
  if (floorPlanId) filter.floorPlan = floorPlanId;
  if (status) filter.status = status;
  if (fromDate || toDate)
    filter.startTime = {
      ...(fromDate ? { $gte: new Date(fromDate) } : {}),
      ...(toDate ? { $lte: new Date(toDate) } : {}),
    };
  const { records, pagination } = await listLayoutRecords(
    Session,
    filter,
    req.query,
    "totalSessions",
    (query) => populateSession(query, true),
    sessionSorts[sort ?? "startTimeAsc"],
  );
  const now = new Date();
  return res.json({
    success: true,
    message: "Sessions retrieved",
    data: {
      sessions: records.map((session) => adminSession(session, now)),
      pagination,
    },
  });
}

export async function getSession(req, res) {
  const session = await populateSession(Session.findById(req.params.id), true);
  if (!session) rejectWrite(404, "Session not found");
  return res.json({
    success: true,
    message: "Session retrieved",
    data: { session: adminSession(session) },
  });
}

async function changeSession(req, change, live) {
  const result = await applicationTransaction(async (dbSession) => {
    const current = await Session.findById(req.params.id).session(dbSession);
    if (!current) rejectWrite(404, "Session not found");
    const expo = await lockScheduleExpo(current.expo, req.user.id, dbSession);
    return change(current, expo, dbSession, new Date());
  });
  if (!result) return;
  const { session, notices, changed = true } = result;
  await publishNotices(
    req,
    notices,
    live &&
      changed && {
        ...live,
        expoId: session.expo,
        sessionId: session.id,
      },
    session.expo,
  );
  return session;
}

function registeredUsers(session, dbSession) {
  return SessionRegistration.distinct("attendee", {
    session: session.id,
    expo: session.expo,
    status: eventRegistrationStatus.REGISTERED,
  }).session(dbSession);
}

function sessionNotice(req, current, recipients, type, dbSession, version) {
  return saveNotices(
    recipients,
    type,
    {
      expo: current.expo,
      sender: req.user.id,
      relatedType: "session",
      relatedId: current.id,
      key:
        version === undefined
          ? undefined
          : type + ":" + current.id + ":" + version,
    },
    dbSession,
  );
}

function requireEditable(current, expo, now) {
  if (![sessionStatus.DRAFT, sessionStatus.PUBLISHED].includes(current.status))
    rejectWrite(409, "Completed and cancelled sessions cannot be edited");
  requireOpenSchedule(expo, now);
}

export async function updateSession(req, res) {
  const changes = editedFields(req.body);
  if (!Object.keys(changes).length)
    rejectWrite(400, "Provide a session field to update");
  const session = await changeSession(
    req,
    async (current, expo, dbSession, now) => {
      requireEditable(current, expo, now);
      const structural = Object.keys(changes).some(
        (key) => !["title", "description"].includes(key),
      );
      if (current.status === sessionStatus.PUBLISHED && current.endTime <= now)
        rejectWrite(409, "Published sessions that have ended cannot be edited");
      if (
        current.status === sessionStatus.PUBLISHED &&
        current.startTime <= now &&
        structural
      )
        rejectWrite(
          409,
          "Only the title and description can change after a published session starts",
        );
      current.set(changes);
      if (current.isModified("startTime") && current.startTime < now)
        rejectWrite(409, "A new start time cannot be in the past");
      const changedCapacity = current.isModified("capacity");
      const moved = ["startTime", "endTime", "venue", "floorPlan"].some(
        (field) => current.isModified(field),
      );
      const madeOpenAccess =
        current.isModified("registrationRequired") &&
        !current.registrationRequired;
      if (changedCapacity || moved || madeOpenAccess) {
        const booked = await countSessionSeats(current.id, dbSession);
        if (booked > current.capacity)
          rejectWrite(
            409,
            "Capacity cannot be lower than active session registrations",
          );
        if (booked && (moved || madeOpenAccess))
          rejectWrite(
            409,
            "Active registrations prevent changes to session times, venue, floor plan or required registration",
          );
      }
      if (structural) await validateSessionSchedule(current, expo, dbSession);
      const changed =
        current.status === sessionStatus.PUBLISHED && current.isModified();
      const notices =
        changed &&
        (moved ||
          changedCapacity ||
          current.isModified("registrationRequired") ||
          current.isModified("sessionType"))
          ? await sessionNotice(
              req,
              current,
              await registeredUsers(current, dbSession),
              types.SESSION_UPDATED,
              dbSession,
              expo.__v + 1,
            )
          : [];
      await current.save({ session: dbSession });
      return { session: current, notices, changed };
    },
    { event: "session:updated", changeType: "updated" },
  );
  return respond(res, session, "Session updated");
}

export async function assignSpeakers(req, res) {
  const session = await changeSession(
    req,
    async (current, expo, dbSession, now) => {
      requireEditable(current, expo, now);
      if (
        current.status === sessionStatus.PUBLISHED &&
        current.startTime <= now
      )
        rejectWrite(
          409,
          "Speaker assignments cannot change after a published session starts",
        );
      current.speakers = req.body.speakerIds;
      await validateSessionSchedule(current, expo, dbSession);
      const changed =
        current.status === sessionStatus.PUBLISHED &&
        current.isModified("speakers");
      const notices = changed
        ? await sessionNotice(
            req,
            current,
            await registeredUsers(current, dbSession),
            types.SESSION_UPDATED,
            dbSession,
            expo.__v + 1,
          )
        : [];
      await current.save({ session: dbSession });
      return { session: current, notices, changed };
    },
    { event: "session:updated", changeType: "speakers" },
  );
  return respond(res, session, "Session speakers updated");
}

export async function deleteSession(req, res) {
  await changeSession(req, async (current, expo, dbSession) => {
    if (current.status !== sessionStatus.DRAFT)
      rejectWrite(409, "Only draft sessions can be deleted");
    if (
      await Feedback.exists({
        expo: current.expo,
        session: current.id,
      }).session(dbSession)
    )
      rejectWrite(409, "Feedback history prevents Session deletion");
    if (
      await SessionRegistration.exists({ session: current.id }).session(
        dbSession,
      )
    )
      rejectWrite(409, "Session registration history prevents deletion");
    await current.deleteOne({ session: dbSession });
    return { session: current };
  });
  return res.json({ success: true, message: "Session deleted", data: {} });
}

export async function publishSession(req, res) {
  const session = await changeSession(
    req,
    async (current, expo, dbSession, now) => {
      requireOpenSchedule(expo, now);
      if (current.status !== sessionStatus.DRAFT || current.startTime <= now)
        rejectWrite(
          409,
          "Only draft sessions that have yet to start can be published",
        );
      current.status = sessionStatus.PUBLISHED;
      current.publishedAt = now;
      await validateSessionSchedule(current, expo, dbSession);
      return { session: await current.save({ session: dbSession }) };
    },
    { event: "schedule:updated", changeType: "published" },
  );
  return respond(res, session, "Session published");
}

export async function unpublishSession(req, res) {
  const session = await changeSession(
    req,
    async (current, expo, dbSession, now) => {
      requireOpenSchedule(expo, now);
      if (
        current.status !== sessionStatus.PUBLISHED ||
        current.startTime <= now
      )
        rejectWrite(
          409,
          "Only published sessions that have yet to start can be unpublished",
        );
      if (await countSessionSeats(current.id, dbSession))
        rejectWrite(409, "Active session registrations prevent unpublishing");
      current.status = sessionStatus.DRAFT;
      current.publishedAt = undefined;
      return { session: await current.save({ session: dbSession }) };
    },
    { event: "schedule:updated", changeType: "unpublished" },
  );
  return respond(res, session, "Session returned to draft");
}

export async function cancelSession(req, res) {
  const session = await changeSession(
    req,
    async (current, expo, dbSession, now) => {
      if (current.status !== sessionStatus.PUBLISHED)
        rejectWrite(409, "Only published sessions can be cancelled");
      const registered = await registeredUsers(current, dbSession);
      const bookmarked = await Bookmark.distinct("attendee", {
        expo: expo.id,
        session: current.id,
        bookmarkType: "session",
      }).session(dbSession);
      const optedIn = await User.distinct("_id", {
        _id: { $in: bookmarked },
        "notificationPreferences.bookmarkReminders": true,
      }).session(dbSession);
      current.status = sessionStatus.CANCELLED;
      current.cancellationReason = req.body.cancellationReason;
      current.cancelledBy = req.user.id;
      current.cancelledAt = now;
      await current.save({ session: dbSession });
      await SessionRegistration.cancelActive(
        { session: current.id },
        req.user.id,
        now,
        "Session cancelled by the organizer",
        dbSession,
      );
      const notices = await sessionNotice(
        req,
        current,
        [...registered, ...optedIn],
        types.SESSION_CANCELLED,
        dbSession,
      );
      return { session: current, notices };
    },
    { event: "session:cancelled", changeType: "cancelled" },
  );
  return respond(res, session, "Session cancelled");
}

export async function completeSession(req, res) {
  const session = await changeSession(
    req,
    async (current, expo, dbSession, now) => {
      if (
        current.status !== sessionStatus.PUBLISHED ||
        current.endTime > now ||
        expo.status === expoStatus.CANCELLED
      )
        rejectWrite(
          409,
          "Only ended published sessions in non-cancelled expos can be completed",
        );
      current.status = sessionStatus.COMPLETED;
      return { session: await current.save({ session: dbSession }) };
    },
    { event: "schedule:updated", changeType: "completed" },
  );
  return respond(res, session, "Session completed");
}
