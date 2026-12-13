import { passNumber, checkIn } from "../services/entryPass.js";
import { sendRegistrationEmail } from "../services/emailService.js";
import { publishNotices } from "../services/notificationService.js";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import Attendee from "../models/Attendee.js";
import EventRegistration from "../models/EventRegistration.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import User from "../models/User.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  activeRegistration,
  cancelEventRegistration,
  countActiveRegistrations,
  registerAttendee,
  registrationClosedReason,
  remainingSlots,
} from "../services/eventRegistrationWrites.js";
import {
  basicExpoFields,
  listLayoutRecords,
  literalSearch,
} from "../utils/layoutQueries.js";

function send(res, message, data, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

function populateRegistration(query, admin = false) {
  query.populate("expo", basicExpoFields + " timezone createdBy");
  if (admin) query.populate("attendee", "name email");
  return query;
}

async function adminViews(records) {
  const userIds = records.map((record) => record.attendee?._id).filter(Boolean);
  const profiles = await Attendee.find({ user: { $in: userIds } }).select(
    "user organization",
  );
  const organizations = new Map(
    profiles.map(({ user, organization }) => [String(user), organization]),
  );
  const now = new Date();
  return records.map((record) =>
    record.toView({
      admin: true,
      organization: organizations.get(String(record.attendee?._id)),
      now,
    }),
  );
}

async function findExpo(id, filter = {}) {
  const expo = await Expo.findOne({ _id: id, ...filter });
  if (!expo) rejectWrite(404, "Expo not found");
  return expo;
}

function withPass(record, view, name) {
  return {
    ...view,
    attendeeName: name,
    registrationNumber: view.expo ? passNumber(record.id, view.expo) : null,
    visit: record.visit ?? null,
  };
}

export async function registerForExpo(req, res) {
  const { phone, organization, jobTitle, purpose } = req.body;
  const { registration, notices, expo } = await registerAttendee(
    req.params.expoId,
    req.user,
    {
      phone,
      organization,
      jobTitle,
      purpose,
      termsAcceptedAt: new Date(),
    },
  );
  await publishNotices(req, notices, null, registration.expo);

  const view = withPass(
    registration,
    registration.toView({ expoRecord: expo }),
    req.user.name,
  );
  const emailStatus = await sendRegistrationEmail(req.user, expo, view);
  return send(
    res,
    "Expo registration completed",
    { registration: view, emailStatus },
    201,
  );
}

export async function checkInAttendee(req, res) {
  const record = await checkIn(
    req.params.expoId,
    req.body.registrationNumber,
    req.user.id,
  );
  const [view] = await adminViews([record]);
  return send(res, "Attendee checked in", {
    registration: withPass(record, view, record.attendee.name),
  });
}

export async function getMyEventRegistrations(req, res) {
  const { status, search, timing, sort } = req.query;
  const now = new Date();
  const filter = { attendee: req.user.id };
  if (status) filter.status = status;
  const match = literalSearch(search);
  if (match || timing) {
    const expoFilter = {};
    if (match)
      expoFilter.$or = [{ title: match }, { city: match }, { venue: match }];
    if (timing === "upcoming") expoFilter.startDate = { $gt: now };
    if (timing === "ongoing") {
      expoFilter.startDate = { $lte: now };
      expoFilter.endDate = { $gt: now };
    }
    if (timing === "ended") expoFilter.endDate = { $lte: now };
    filter.expo = { $in: await Expo.distinct("_id", expoFilter) };
  }
  const { records, pagination } = await listRegistrations(
    filter,
    req.query,
    sort,
  );
  return send(res, "Your registrations retrieved", {
    registrations: records.map((record) => {
      const view = record.toView({ now });
      if (view.expo && view.status === eventRegistrationStatus.REGISTERED)
        view.registrationNumber = passNumber(record.id, view.expo);
      return view;
    }),
    pagination,
  });
}

function listRegistrations(filter, query, sort, admin = false) {
  const direction = sort === "oldest" ? 1 : -1;
  return listLayoutRecords(
    EventRegistration,
    filter,
    query,
    "totalRegistrations",
    (list) => populateRegistration(list, admin),
    { registeredAt: direction, _id: direction },
  );
}

export async function getMyEventRegistration(req, res) {
  const record = await populateRegistration(
    EventRegistration.findOne({
      _id: req.params.registrationId,
      attendee: req.user.id,
    }),
  );
  if (!record) rejectWrite(404, "Registration not found");
  return send(res, "Registration retrieved", {
    registration: withPass(record, record.toView(), req.user.name),
  });
}

export async function getMyExpoRegistration(req, res) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId);
  const filter = { expo: expo.id, attendee: req.user.id };
  const active = await populateRegistration(
    EventRegistration.findOne({ ...filter, ...activeRegistration }),
  );
  const visible = expo.status === expoStatus.PUBLISHED && expo.endDate > now;
  if (!visible && !active && !(await EventRegistration.exists(filter)))
    rejectWrite(404, "Expo not found");
  return send(res, "Registration status retrieved", {
    isRegistered: Boolean(active),
    registration: active
      ? withPass(active, active.toView({ now }), req.user.name)
      : null,
  });
}

export async function cancelMyRegistration(req, res) {
  if (Array.isArray(req.body))
    rejectWrite(400, "Provide a cancellation object");
  const { registration, notices } = await cancelEventRegistration(
    req.params.registrationId,
    req.user,
    req.body?.reason,
    false,
  );
  await publishNotices(req, notices, null, registration.expo);
  return send(res, "Registration cancelled", {
    registration: registration.toView(),
  });
}

export async function getExpoRegistrations(req, res) {
  const expo = await findExpo(req.params.expoId);
  const { status, search, sort, checkedIn } = req.query;
  const filter = { expo: expo.id };
  if (status) filter.status = status;
  if (checkedIn !== undefined) {
    if (status && status !== eventRegistrationStatus.REGISTERED)
      rejectWrite(400, "Check-in filters apply only to registered attendees.");
    filter.status = eventRegistrationStatus.REGISTERED;
    filter.checkedInAt = checkedIn === "true" ? { $ne: null } : null;
  }
  const match = literalSearch(search);
  if (match) {
    const [users, profiles] = await Promise.all([
      User.distinct("_id", { $or: [{ name: match }, { email: match }] }),
      Attendee.distinct("user", { organization: match }),
    ]);
    filter.attendee = { $in: [...users, ...profiles] };
  }
  const { records, pagination } = await listRegistrations(
    filter,
    req.query,
    sort,
    true,
  );
  return send(res, "Expo registrations retrieved", {
    registrations: await adminViews(records),
    pagination,
  });
}

export async function getEventRegistration(req, res) {
  const record = await populateRegistration(
    EventRegistration.findById(req.params.registrationId),
    true,
  );
  if (!record) rejectWrite(404, "Registration not found");
  const [view] = await adminViews([record]);
  const registration = record.expo?.createdBy?.equals(req.user.id)
    ? withPass(record, view, record.attendee?.name)
    : view;
  return send(res, "Registration retrieved", { registration });
}

export async function cancelRegistrationAsAdmin(req, res) {
  const { registration, notices } = await cancelEventRegistration(
    req.params.registrationId,
    req.user,
    req.body.reason,
    true,
  );
  await publishNotices(req, notices, null, registration.expo);
  return send(res, "Registration cancelled", {
    registration: registration.toView({ admin: true }),
  });
}

export async function getRegistrationAvailability(req, res) {
  const now = new Date();
  const expo = await findExpo(req.params.expoId, publicExpoFilter(now));
  const capacity = expo.attendeeCapacity;
  const remaining =
    capacity === null
      ? null
      : remainingSlots(capacity, await countActiveRegistrations(expo.id));
  return send(res, "Registration availability retrieved", {
    registrationOpen: !registrationClosedReason(expo, now) && remaining !== 0,
    capacity,
    remainingSlots: remaining,
    registrationDeadline: expo.registrationDeadline ?? null,
  });
}

export async function getRegistrationSummary(req, res) {
  const expo = await findExpo(req.params.expoId);
  const rows = await EventRegistration.aggregate([
    { $match: { expo: expo._id } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const active =
    rows.find((row) => row._id === eventRegistrationStatus.REGISTERED)?.count ??
    0;
  const cancelled =
    rows.find((row) => row._id === eventRegistrationStatus.CANCELLED)?.count ??
    0;
  return send(res, "Registration summary retrieved", {
    totalRegistrations: active + cancelled,
    activeRegistrations: active,
    cancelledRegistrations: cancelled,
    capacity: expo.attendeeCapacity,
    remainingSlots: remainingSlots(expo.attendeeCapacity, active),
  });
}
