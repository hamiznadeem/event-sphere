import { expoStatus } from "../constants/expoStatus.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import Expo from "../models/Expo.js";
import FloorPlan from "../models/FloorPlan.js";
import Session, { normalizeVenue } from "../models/Session.js";
import Speaker from "../models/Speaker.js";
import { sessionOverlap } from "../utils/scheduleDates.js";
import { rejectWrite } from "./applicationWrites.js";

export const scheduleExpoStatuses = [expoStatus.DRAFT, expoStatus.PUBLISHED];

export async function lockScheduleExpo(expoId, adminId, dbSession) {
  const expo = await Expo.findById(expoId).session(dbSession);
  if (!expo) rejectWrite(404, "Expo not found");
  if (!expo.createdBy.equals(adminId))
    rejectWrite(403, "Only the expo creator can change the schedule");
  // Layout writes and Expo lifecycle changes also write this document.
  await Expo.updateOne(
    { _id: expo.id },
    { $inc: { __v: 1 } },
    { session: dbSession, timestamps: false },
  );
  return expo;
}

export function requireOpenSchedule(expo, now = new Date()) {
  if (!scheduleExpoStatuses.includes(expo.status) || expo.endDate <= now) {
    rejectWrite(
      409,
      "Only draft or published expos that have not ended can be scheduled",
    );
  }
}

export async function lockSpeaker(speakerId, dbSession) {
  const speaker = await Speaker.findById(speakerId).session(dbSession);
  if (!speaker) rejectWrite(404, "Speaker not found");
  // A shared speaker write coordinates bookings across different Expo documents.
  await Speaker.updateOne(
    { _id: speaker.id },
    { $inc: { __v: 1 } },
    { session: dbSession, timestamps: false },
  );
  return speaker;
}

export async function hasPublishedSpeakerSession(
  speakerIds,
  timeFilter,
  dbSession,
) {
  const expos = await Session.distinct("expo", {
    speakers: { $in: speakerIds },
    status: sessionStatus.PUBLISHED,
    ...timeFilter,
  }).session(dbSession);
  return (
    expos.length > 0 &&
    Boolean(
      await Expo.exists({
        _id: { $in: expos },
        status: { $in: scheduleExpoStatuses },
      }).session(dbSession),
    )
  );
}

export async function validateSessionSchedule(current, expo, dbSession) {
  if (
    !current.startTime ||
    !current.endTime ||
    current.endTime <= current.startTime
  ) {
    rejectWrite(400, "End time must be later than start time");
  }
  if (current.startTime < expo.startDate || current.endTime > expo.endDate) {
    rejectWrite(409, "Session times must fit within the expo dates");
  }
  if (
    current.floorPlan &&
    !(await FloorPlan.exists({ _id: current.floorPlan, expo: expo.id }).session(
      dbSession,
    ))
  ) {
    rejectWrite(409, "The floor plan must belong to this expo");
  }

  // Pick speakers in a stable order when sessions share more than one person.
  for (const id of current.speakers.map(String).sort()) {
    const speaker = await lockSpeaker(id, dbSession);
    if (!speaker.isActive) rejectWrite(409, "Assigned speakers must be active");
  }
  if (current.status !== sessionStatus.PUBLISHED) return;
  if (!current.speakers.length && current.sessionType !== "networking") {
    rejectWrite(
      409,
      "Assign at least one speaker before publishing this session",
    );
  }

  const overlap = {
    _id: { $ne: current._id },
    ...sessionOverlap(current.startTime, current.endTime),
  };
  if (
    await Session.exists({
      ...overlap,
      expo: expo.id,
      venueKey: normalizeVenue(current.venue),
      status: sessionStatus.PUBLISHED,
    }).session(dbSession)
  ) {
    rejectWrite(
      409,
      "The selected venue already has a published session during this time",
    );
  }
  if (
    current.speakers.length &&
    (await hasPublishedSpeakerSession(current.speakers, overlap, dbSession))
  ) {
    rejectWrite(
      409,
      "The selected speaker is already assigned to another session during this time",
    );
  }
}
