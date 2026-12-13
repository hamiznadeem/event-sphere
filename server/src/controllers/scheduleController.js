import { sessionStatus } from "../constants/sessionStatus.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import Session, { publicSessionFilter } from "../models/Session.js";
import Speaker from "../models/Speaker.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { groupSessionsByDate, localDayRange } from "../utils/scheduleDates.js";
import { listLayoutRecords } from "../utils/layoutQueries.js";
import { sessionSorts } from "../validators/sessionValidator.js";
import { speakerSorts } from "../validators/speakerValidator.js";
import {
  adminSession,
  populateSession,
  sessionSearch,
} from "./sessionController.js";
import { speakerSearch } from "./speakerController.js";

async function findExpo(id, now, admin = false) {
  const expo = await Expo.findOne({
    _id: id,
    ...(admin ? {} : publicExpoFilter(now)),
  });
  if (!expo) rejectWrite(404, "Expo not found");
  return expo;
}

function activeSessions(expo, now) {
  return {
    expo: expo.id,
    ...publicSessionFilter(now),
  };
}

function filterTimes(filter, { date, timing }, timezone, now) {
  const conditions = [];
  if (date) {
    const { start, end } = localDayRange(date, timezone);
    if (start >= end) conditions.push({ _id: { $in: [] } });
    else conditions.push({ startTime: { $lt: end }, endTime: { $gt: start } });
  }
  if (timing === "upcoming") conditions.push({ startTime: { $gt: now } });
  if (timing === "ongoing")
    conditions.push({ startTime: { $lte: now }, endTime: { $gt: now } });
  if (timing === "ended") conditions.push({ endTime: { $lte: now } });
  if (conditions.length) filter.$and = conditions;
  return filter;
}

async function sendSchedule(req, res, admin) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId, now, admin);
  const filter = sessionSearch({ expo: expo.id }, req.query);
  if (!admin)
    filter.status = { $in: [sessionStatus.PUBLISHED, sessionStatus.COMPLETED] };
  else if (req.query.status) filter.status = req.query.status;
  filterTimes(filter, req.query, expo.timezone, now);
  const sessions = await populateSession(
    Session.find(filter).sort(sessionSorts.startTimeAsc),
    admin,
  );
  const views = sessions.map((session) =>
    admin ? adminSession(session, now) : session.toView(false, now),
  );
  return res.json({
    success: true,
    message: "Expo schedule retrieved",
    data: {
      expoId: expo.id,
      timezone: expo.timezone,
      schedule: groupSessionsByDate(views, expo.timezone),
    },
  });
}

export const getExpoSchedule = (req, res) => sendSchedule(req, res, true);
export const getPublicSchedule = (req, res) => sendSchedule(req, res, false);

export async function getPublicSessions(req, res) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId, now);
  const filter = sessionSearch(activeSessions(expo, now), req.query);
  filterTimes(filter, req.query, expo.timezone, now);
  const { records, pagination } = await listLayoutRecords(
    Session,
    filter,
    req.query,
    "totalSessions",
    populateSession,
    sessionSorts[req.query.sort ?? "startTimeAsc"],
  );
  return res.json({
    success: true,
    message: "Public sessions retrieved",
    data: {
      sessions: records.map((session) => session.toView(false, now)),
      pagination,
    },
  });
}

export async function getPublicSession(req, res) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId, now);
  const session = await populateSession(
    Session.findOne({
      ...activeSessions(expo, now),
      _id: req.params.sessionId,
    }),
  );
  if (!session) rejectWrite(404, "Session not found");
  return res.json({
    success: true,
    message: "Session retrieved",
    data: { session: session.toView(false, now) },
  });
}

export async function getPublicSpeakers(req, res) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId, now);
  const speakerIds = await Session.distinct(
    "speakers",
    activeSessions(expo, now),
  );
  const filter = speakerSearch(
    { _id: { $in: speakerIds }, isActive: true },
    req.query,
  );
  const { records, pagination } = await listLayoutRecords(
    Speaker,
    filter,
    req.query,
    "totalSpeakers",
    undefined,
    speakerSorts[req.query.sort ?? "nameAsc"],
  );
  return res.json({
    success: true,
    message: "Public speakers retrieved",
    data: {
      speakers: records.map((speaker) => speaker.toPublic()),
      pagination,
    },
  });
}

export async function getPublicSpeaker(req, res) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId, now);
  const speaker = await Speaker.findOne({
    _id: req.params.speakerId,
    isActive: true,
  });
  if (!speaker) rejectWrite(404, "Speaker not found");
  const sessions = await populateSession(
    Session.find({
      ...activeSessions(expo, now),
      speakers: speaker.id,
    }).sort(sessionSorts.startTimeAsc),
  );
  if (!sessions.length) rejectWrite(404, "Speaker not found");
  return res.json({
    success: true,
    message: "Speaker retrieved",
    data: {
      speaker: speaker.toPublic(),
      sessions: sessions.map((session) => session.toView(false, now)),
    },
  });
}
