import { publishNotices } from "../services/notificationService.js";
import mongoose from "mongoose";
import { eventRegistrationStatus as registrationStatus } from "../constants/eventRegistrationStatus.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import Session, { publicSessionFilter } from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import User from "../models/User.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  activeRegistration,
  remainingSlots,
} from "../services/eventRegistrationWrites.js";
import {
  cancelBooking,
  countSessionSeats,
  registerForSession,
} from "../services/sessionRegistrationWrites.js";
import {
  basicExpoFields,
  listLayoutRecords,
  literalSearch,
} from "../utils/layoutQueries.js";
import {
  groupSessionsByDate,
  localDayRange,
  sessionOverlap,
} from "../utils/scheduleDates.js";

const registrationDetails = [
  { path: "expo", select: basicExpoFields + " timezone" },
  {
    path: "session",
    select:
      "title sessionType venue startTime endTime status registrationRequired speakers",
    populate: {
      path: "speakers",
      select:
        "name designation organization biography expertise profileImage website linkedin isActive",
    },
  },
];
const adminDetails = [
  ...registrationDetails,
  { path: "attendee", select: "name email" },
];
const personalScheduleDays = 90;

function send(res, message, data, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

function sessionTimeFilter(timing, now) {
  if (timing === "upcoming") return { startTime: { $gt: now } };
  if (timing === "ongoing")
    return { startTime: { $lte: now }, endTime: { $gt: now } };
  if (timing === "ended") return { endTime: { $lte: now } };
  return {};
}

export async function createSessionRegistration(req, res) {
  if (Array.isArray(req.body))
    rejectWrite(400, "Send an empty registration request");
  const { registration, notices } = await registerForSession(
    req.params.sessionId,
    req.user,
  );
  await publishNotices(req, notices, null, registration.expo);
  return send(
    res,
    "Session registration completed",
    { registration: registration.toView() },
    201,
  );
}

export async function getMySessionRegistrations(req, res) {
  const { expoId, status, timing, search, sort = "newest" } = req.query;
  const now = new Date();
  const filter = { attendee: req.user._id };
  if (expoId) filter.expo = new mongoose.Types.ObjectId(expoId);
  if (status) filter.status = status;
  const sessionFilter = sessionTimeFilter(timing, now);
  const match = literalSearch(search);
  if (match) sessionFilter.$or = [{ title: match }, { venue: match }];
  const currentPage = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  const chronological = sort === "startTimeAsc" || sort === "startTimeDesc";
  const direction = sort === "oldest" || sort === "startTimeAsc" ? 1 : -1;
  const order = {
    [chronological ? "sessionInfo.startTime" : "registeredAt"]: direction,
    _id: direction,
  };

  // Join before sorting or counting so session filters apply to the entire history.
  const [result] = await SessionRegistration.aggregate([
    { $match: filter },
    {
      $lookup: {
        from: Session.collection.name,
        localField: "session",
        foreignField: "_id",
        as: "sessionInfo",
        pipeline: [{ $match: sessionFilter }, { $project: { startTime: 1 } }],
      },
    },
    { $unwind: "$sessionInfo" },
    {
      $facet: {
        records: [
          { $sort: order },
          { $skip: (currentPage - 1) * limit },
          { $limit: limit },
          { $unset: "sessionInfo" },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);
  const totalRegistrations = result.total[0]?.count ?? 0;
  const records = await SessionRegistration.populate(
    result.records.map((record) => SessionRegistration.hydrate(record)),
    registrationDetails,
  );
  return send(res, "Your session registrations retrieved", {
    registrations: records.map((record) => record.toView({ now })),
    pagination: {
      currentPage,
      totalPages: Math.ceil(totalRegistrations / limit),
      totalRegistrations,
      limit,
    },
  });
}

async function getRegistration(req, res, admin) {
  const registration = await SessionRegistration.findOne({
    _id: req.params.registrationId,
    ...(admin ? {} : { attendee: req.user.id }),
  }).populate(admin ? adminDetails : registrationDetails);
  if (!registration) rejectWrite(404, "Session registration not found");
  return send(res, "Session registration retrieved", {
    registration: registration.toView({ admin }),
  });
}

export const getMySessionRegistration = (req, res) =>
  getRegistration(req, res, false);
export const getAdminSessionRegistration = (req, res) =>
  getRegistration(req, res, true);

export async function getMySessionRegistrationStatus(req, res) {
  const session = await Session.findById(req.params.sessionId);
  if (!session) rejectWrite(404, "Session not found");
  const filter = { session: session.id, attendee: req.user.id };
  const registration = await SessionRegistration.findOne({
    ...filter,
    ...activeRegistration,
  }).populate(registrationDetails);
  if (!registration) {
    const now = new Date();
    const visible =
      session.status === publicSessionFilter(now).status &&
      session.endTime > now &&
      (await Expo.exists({ _id: session.expo, ...publicExpoFilter(now) }));
    if (!visible && !(await SessionRegistration.exists(filter)))
      rejectWrite(404, "Session not found");
  }
  return send(res, "Session registration status retrieved", {
    isRegistered: Boolean(registration),
    registration: registration?.toView() ?? null,
  });
}

async function cancel(req, res, admin) {
  if (Array.isArray(req.body))
    rejectWrite(400, "Provide a cancellation object");
  const { registration, notices } = await cancelBooking(
    req.params.registrationId,
    req.user,
    req.body?.reason,
    admin,
  );
  await publishNotices(req, notices, null, registration.expo);
  return send(res, "Session registration cancelled", {
    registration: registration.toView({ admin }),
  });
}
export const cancelMySessionRegistration = (req, res) =>
  cancel(req, res, false);
export const cancelAdminSessionRegistration = (req, res) =>
  cancel(req, res, true);

export async function getAdminSessionRegistrations(req, res) {
  const session = await Session.exists({ _id: req.params.sessionId });
  if (!session) rejectWrite(404, "Session not found");
  const filter = { session: session._id };
  if (req.query.status) filter.status = req.query.status;
  const match = literalSearch(req.query.search);
  if (match)
    filter.attendee = {
      $in: await User.distinct("_id", {
        $or: [{ name: match }, { email: match }],
      }),
    };
  const direction = req.query.sort === "oldest" ? 1 : -1;
  const { records, pagination } = await listLayoutRecords(
    SessionRegistration,
    filter,
    req.query,
    "totalRegistrations",
    (query) => query.populate(adminDetails),
    { registeredAt: direction, _id: direction },
  );
  return send(res, "Session registrations retrieved", {
    registrations: records.map((record) => record.toView({ admin: true })),
    pagination,
  });
}

export async function getSessionRegistrationSummary(req, res) {
  const session = await Session.findById(req.params.sessionId);
  if (!session) rejectWrite(404, "Session not found");
  const rows = await SessionRegistration.aggregate([
    { $match: { session: session._id } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const active =
    rows.find((row) => row._id === registrationStatus.REGISTERED)?.count ?? 0;
  const cancelled =
    rows.find((row) => row._id === registrationStatus.CANCELLED)?.count ?? 0;
  return send(res, "Session registration summary retrieved", {
    capacity: session.capacity,
    totalRegistrations: active + cancelled,
    activeRegistrations: active,
    cancelledRegistrations: cancelled,
    remainingSeats: session.registrationRequired
      ? remainingSlots(session.capacity, active)
      : null,
  });
}

export async function getSessionAvailability(req, res) {
  const { expoId, sessionId } = req.params;
  const now = new Date();
  if (!(await Expo.exists({ _id: expoId, ...publicExpoFilter(now) })))
    rejectWrite(404, "Expo not found");
  const session = await Session.findOne({
    _id: sessionId,
    expo: expoId,
    ...publicSessionFilter(now),
  });
  if (!session) rejectWrite(404, "Session not found");
  const { registrationRequired, capacity } = session;
  const registeredCount = registrationRequired
    ? await countSessionSeats(session.id)
    : null;
  const remainingSeats = registrationRequired
    ? remainingSlots(capacity, registeredCount)
    : null;
  return send(res, "Session availability retrieved", {
    registrationRequired,
    registrationOpen:
      registrationRequired && session.startTime > now && remainingSeats > 0,
    capacity,
    registeredCount,
    remainingSeats,
  });
}

export async function getMySchedule(req, res) {
  const { expoId, date, timing } = req.query;
  const now = new Date();
  const filter = { attendee: req.user.id, ...activeRegistration };
  let timezone = "UTC";
  if (expoId) {
    const expo = await Expo.findOne({ _id: expoId, ...publicExpoFilter(now) });
    if (!expo) rejectWrite(404, "Expo not found");
    filter.expo = expo.id;
    timezone = expo.timezone;
  }
  const { start, end } = date
    ? localDayRange(date, timezone)
    : {
        start: now,
        end: new Date(now.getTime() + personalScheduleDays * 86_400_000),
      };
  const sessions =
    start < end
      ? await SessionRegistration.find(filter).populate([
          { ...registrationDetails[0], match: publicExpoFilter(now) },
          {
            ...registrationDetails[1],
            match: {
              ...publicSessionFilter(now),
              $and: [
                sessionOverlap(start, end),
                sessionTimeFilter(timing, now),
              ],
            },
          },
        ])
      : [];

  const activities = sessions
    .filter((record) => record.session && record.expo)
    .map((record) => {
      const view = record.toView({ now });
      return {
        registrationId: view.id,
        sessionId: view.session,
        expoId: view.expo,
        expoTitle: view.expoDetails.title,
        ...view.sessionDetails,
        status: view.status,
      };
    });
  activities.sort(
    (first, second) =>
      first.startTime - second.startTime ||
      first.sessionId.localeCompare(second.sessionId),
  );
  return send(res, "Personal schedule retrieved", {
    timezone,
    schedule: groupSessionsByDate(activities, timezone),
  });
}
