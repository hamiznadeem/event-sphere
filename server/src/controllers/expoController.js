import mongoose from "mongoose";
import { activeApplicationStatuses } from "../constants/applicationStatus.js";
import { activeReservationStatuses } from "../constants/boothStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { notificationTypes as types } from "../constants/notificationTypes.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import { expoBanners } from "../middleware/uploadMiddleware.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import Conversation from "../models/Conversation.js";
import EventRegistration from "../models/EventRegistration.js";
import Expo, {
  expoTextLimits,
  pastExpoFilter,
  publicExpoFilter,
} from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import Feedback from "../models/Feedback.js";
import FloorPlan from "../models/FloorPlan.js";
import Session from "../models/Session.js";
import SupportTicket from "../models/SupportTicket.js";
import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import {
  activeRegistration,
  countActiveRegistrations,
} from "../services/eventRegistrationWrites.js";
import { isImageFilename, removeImage } from "../utils/imageFiles.js";
import {
  expoRecipients,
  publishNotices,
  saveNotices,
} from "../services/notificationService.js";
import { expoSorts } from "../validators/expoValidator.js";

const dateFields = ["startDate", "endDate", "registrationDeadline"];
const registrationFields = ["attendeeCapacity", "attendeeRegistrationOpen"];
const importantFields = [
  ...dateFields,
  ...registrationFields,
  "timezone",
  "venue",
  "address",
  "city",
  "country",
];
const editableFields = [
  ...Object.keys(expoTextLimits),
  ...dateFields,
  ...registrationFields,
  "timezone",
];

function getExpoFields(body = {}) {
  const fields = {};
  for (const field of editableFields) {
    if (Object.hasOwn(body, field)) fields[field] = body[field];
  }
  return fields;
}

export const expoNotFound = { success: false, message: "Expo not found" };

export function expoConflict(res, message) {
  return res.status(409).json({ success: false, message });
}

async function saveExpo(req, res, write, message, status = 200) {
  let result;
  try {
    result = await write();
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const errors = Object.entries(error.errors).map(([field, detail]) => ({
        field,
        message:
          detail.kind === "user defined"
            ? detail.message
            : `${field} is invalid`,
      }));
      return res
        .status(400)
        .json({ success: false, message: "Validation failed", errors });
    }
    if (
      error instanceof mongoose.Error.VersionError ||
      error instanceof mongoose.Error.DocumentNotFoundError
    ) {
      return expoConflict(res, "Expo changed. Reload it and try again.");
    }
    throw error;
  }
  const { expo, notices, live } = result;
  await publishNotices(
    req,
    notices,
    live && { expoId: expo.id, ...live },
    expo.id,
  );
  return res
    .status(status)
    .json({ success: true, message, data: { expo: expo.toAdmin() } });
}

export function createExpo(req, res) {
  const fields = getExpoFields(req.body);
  if (new Date(fields.startDate) <= new Date()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: [
        { field: "startDate", message: "Start date must be in the future" },
      ],
    });
  }
  const expo = new Expo({ ...fields, createdBy: req.user.id });
  return saveExpo(
    req,
    res,
    async () => ({ expo: await expo.save() }),
    "Expo created successfully",
    201,
  );
}

async function listExpos(req, res, publicOnly) {
  const {
    page = "1",
    limit = "10",
    search = "",
    city = "",
    status,
    timing,
    fromDate,
    toDate,
    sort = publicOnly ? "startDateAsc" : "newest",
  } = req.query;
  const now = new Date();
  const filter = publicOnly ? publicExpoFilter(now) : {};
  if (!publicOnly && status) filter.status = status;
  if (search.trim()) {
    const match = new RegExp(RegExp.escape(search.trim()), "i");
    filter.$or = ["title", "theme", "venue", "city"].map((field) => ({
      [field]: match,
    }));
  }
  if (city.trim())
    filter.city = new RegExp("^" + RegExp.escape(city.trim()) + "$", "i");

  const startDate = {};
  if (fromDate) startDate.$gte = new Date(fromDate);
  if (toDate) startDate.$lte = new Date(toDate);
  if (timing === "upcoming") startDate.$gt = now;
  if (timing === "ongoing" && (!startDate.$lte || startDate.$lte > now)) {
    startDate.$lte = now;
  }
  if (Object.keys(startDate).length) filter.startDate = startDate;

  const currentPage = Number(page);
  const pageSize = Number(limit);
  const [expos, totalExpos] = await Promise.all([
    Expo.find(filter)
      .sort(expoSorts[sort])
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize),
    Expo.countDocuments(filter),
  ]);
  return res.json({
    success: true,
    message: "Expos retrieved successfully",
    data: {
      expos: expos.map((expo) =>
        publicOnly ? expo.toPublic(now) : expo.toAdmin(now),
      ),
      pagination: {
        currentPage,
        totalPages: Math.ceil(totalExpos / pageSize),
        totalExpos,
        limit: pageSize,
      },
    },
  });
}

export function getExpos(req, res) {
  return listExpos(req, res, false);
}

// Archive cards do not grant access to expired detail pages or registration.
export async function getPastExpos(req, res) {
  const currentPage = Number(req.query.page || 1);
  const limit = 6;
  const filter = pastExpoFilter();
  const [rows, totalExpos] = await Promise.all([
    Expo.find(filter)
      .select("title theme city country startDate endDate timezone bannerImage")
      .sort({ endDate: -1, _id: -1 })
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .lean(),
    Expo.countDocuments(filter),
  ]);
  const expos = rows.map(({ _id, bannerImage, ...card }) => ({
    id: String(_id),
    ...card,
    bannerImage:
      bannerImage?.startsWith(expoBanners.url + "/") &&
      isImageFilename(bannerImage.slice(expoBanners.url.length + 1))
        ? bannerImage
        : null,
    timing: "ended",
  }));
  return res.json({
    success: true,
    message: "Past expos retrieved successfully",
    data: {
      expos,
      pagination: {
        currentPage,
        totalPages: Math.ceil(totalExpos / limit),
        totalExpos,
        limit,
      },
    },
  });
}

export function getPublicExpos(req, res) {
  return listExpos(req, res, true);
}

export async function getExpoById(req, res) {
  const expo = await Expo.findById(req.params.id);
  if (!expo) return res.status(404).json(expoNotFound);
  return res.json({
    success: true,
    message: "Expo retrieved successfully",
    data: { expo: expo.toAdmin() },
  });
}

export async function getPublicExpoById(req, res) {
  const now = new Date();
  const expo = await Expo.findOne({
    _id: req.params.id,
    ...publicExpoFilter(now),
  });
  if (!expo) return res.status(404).json(expoNotFound);
  return res.json({
    success: true,
    message: "Expo retrieved successfully",
    data: { expo: expo.toPublic(now) },
  });
}

async function readOwnedExpo(req, session) {
  const expo = await Expo.findOne({
    _id: req.expo.id,
    createdBy: req.user.id,
  }).session(session);
  if (!expo) rejectWrite(404, expoNotFound.message);
  return expo;
}

function activeApplications(expo, session) {
  return ExpoApplication.exists({
    expo: expo.id,
    status: { $in: activeApplicationStatuses },
  }).session(session);
}

function activeBoothReservations(expo, session) {
  return BoothReservation.exists({
    expo: expo.id,
    status: { $in: activeReservationStatuses },
  }).session(session);
}

function activeAttendeeRegistrations(expo, session) {
  return EventRegistration.exists({
    expo: expo.id,
    ...activeRegistration,
  }).session(session);
}

async function noticeForExpo(expo, type, sender, session) {
  const recipients = await expoRecipients(
    expo.id,
    session,
    type === types.EXPO_CANCELLED,
  );
  return saveNotices(
    recipients,
    type,
    {
      expo: expo.id,
      sender,
      relatedType: "expo",
      relatedId: expo.id,
      key: type + ":" + expo.id + ":" + (expo.__v + 1),
    },
    session,
  );
}

export function updateExpo(req, res) {
  const changes = getExpoFields(req.body);
  if (!Object.keys(changes).length) {
    return res
      .status(400)
      .json({ success: false, message: "Provide an expo field to update" });
  }
  const needsTransaction = importantFields.some((field) =>
    Object.hasOwn(changes, field),
  );
  async function write(expo, session) {
    if ([expoStatus.COMPLETED, expoStatus.CANCELLED].includes(expo.status)) {
      rejectWrite(409, "Completed and cancelled expos cannot be edited");
    }
    const now = new Date();
    const started =
      expo.status === expoStatus.PUBLISHED && expo.startDate <= now;
    expo.set(changes);
    if (started && expo.isModified("startDate"))
      rejectWrite(
        409,
        "The start date cannot change after a published expo starts",
      );
    if (
      dateFields.some((field) => expo.isModified(field)) &&
      (await activeApplications(expo, session))
    ) {
      rejectWrite(
        409,
        "Expo dates cannot change while applications are pending or approved",
      );
    }
    if (
      dateFields.some((field) => expo.isModified(field)) &&
      (await activeBoothReservations(expo, session))
    ) {
      rejectWrite(
        409,
        "Expo dates cannot change while booths are reserved or allocated",
      );
    }
    if (
      ["startDate", "endDate"].some((field) => expo.isModified(field)) &&
      (await Session.exists({
        expo: expo.id,
        status: { $ne: sessionStatus.CANCELLED },
        $or: [
          { startTime: { $lt: expo.startDate } },
          { endTime: { $gt: expo.endDate } },
        ],
      }).session(session))
    ) {
      rejectWrite(409, "Expo dates must include all non-cancelled sessions");
    }
    if (
      ["startDate", "endDate"].some((field) => expo.isModified(field)) &&
      (await activeAttendeeRegistrations(expo, session))
    ) {
      rejectWrite(
        409,
        "Expo start and end dates cannot change while attendees are registered",
      );
    }
    if (
      expo.isModified("attendeeCapacity") &&
      expo.attendeeCapacity !== null &&
      expo.attendeeCapacity < (await countActiveRegistrations(expo.id, session))
    ) {
      rejectWrite(
        409,
        "Attendee capacity cannot be lower than active registrations",
      );
    }
    if (
      expo.isModified("attendeeRegistrationOpen") &&
      expo.attendeeRegistrationOpen &&
      (expo.startDate <= now ||
        (expo.registrationDeadline && expo.registrationDeadline <= now))
    ) {
      rejectWrite(
        409,
        "Attendee registration cannot reopen after the deadline or expo start",
      );
    }
    const publicChange =
      expo.status === expoStatus.PUBLISHED && expo.isModified();
    const notices =
      publicChange && importantFields.some((field) => expo.isModified(field))
        ? await noticeForExpo(expo, types.EXPO_UPDATED, req.user.id, session)
        : [];
    await expo.save({ session });
    return {
      expo,
      notices,
      live: publicChange && { event: "expo:updated", changeType: "updated" },
    };
  }
  return saveExpo(
    req,
    res,
    () =>
      needsTransaction
        ? applicationTransaction(
            async (session) =>
              write(await readOwnedExpo(req, session), session),
            { standalone: true },
          )
        : write(req.expo, null),
    "Expo updated successfully",
  );
}

export function publishExpo(req, res) {
  return saveExpo(
    req,
    res,
    () =>
      applicationTransaction(
        async (session) => {
          const expo = await readOwnedExpo(req, session);
          if (expo.status !== expoStatus.DRAFT)
            rejectWrite(409, "Only draft expos can be published");
          const now = new Date();
          if (expo.startDate <= now || expo.endDate <= now)
            rejectWrite(409, "An expo that has started cannot be published");
          if (expo.registrationDeadline && expo.registrationDeadline <= now)
            rejectWrite(409, "The registration deadline has passed");
          expo.status = expoStatus.PUBLISHED;
          expo.publishedAt = now;
          const notices = await noticeForExpo(
            expo,
            types.EXPO_PUBLISHED,
            req.user.id,
            session,
          );
          await expo.save({ session });
          return {
            expo,
            notices,
            live: { event: "expo:updated", changeType: "published" },
          };
        },
        { standalone: true },
      ),
    "Expo published successfully",
  );
}

export function unpublishExpo(req, res) {
  return saveExpo(
    req,
    res,
    () =>
      applicationTransaction(
        async (session) => {
          const expo = await readOwnedExpo(req, session);
          if (
            expo.status !== expoStatus.PUBLISHED ||
            expo.startDate <= new Date()
          ) {
            rejectWrite(
              409,
              "Only published expos that have yet to start can be unpublished",
            );
          }
          if (await activeApplications(expo, session))
            rejectWrite(
              409,
              "An expo with pending or approved applications cannot be unpublished",
            );
          if (await activeBoothReservations(expo, session)) {
            rejectWrite(
              409,
              "An expo with active booth reservations cannot be unpublished",
            );
          }
          if (await activeAttendeeRegistrations(expo, session)) {
            rejectWrite(
              409,
              "An expo with active attendee registrations cannot be unpublished",
            );
          }
          expo.status = expoStatus.DRAFT;
          expo.publishedAt = undefined;
          await expo.save({ session });
          return {
            expo,
            live: {
              event: "expo:updated",
              changeType: "unpublished",
              invalidate: true,
            },
          };
        },
        { standalone: true },
      ),
    "Expo returned to draft",
  );
}

export function cancelExpo(req, res) {
  return saveExpo(
    req,
    res,
    () =>
      applicationTransaction(
        async (session) => {
          const expo = await readOwnedExpo(req, session);
          if (expo.status !== expoStatus.PUBLISHED)
            rejectWrite(409, "Only published expos can be cancelled");
          expo.status = expoStatus.CANCELLED;
          const notices = await noticeForExpo(
            expo,
            types.EXPO_CANCELLED,
            req.user.id,
            session,
          );
          await expo.save({ session });
          return {
            expo,
            notices,
            live: {
              event: "expo:cancelled",
              changeType: "cancelled",
              invalidate: true,
            },
          };
        },
        { standalone: true },
      ),
    "Expo cancelled successfully",
  );
}

export function completeExpo(req, res) {
  const { expo } = req;
  if (expo.status !== expoStatus.PUBLISHED || expo.endDate > new Date()) {
    return expoConflict(
      res,
      "Only published expos that have ended can be completed",
    );
  }
  expo.status = expoStatus.COMPLETED;
  return saveExpo(
    req,
    res,
    async () => ({
      expo: await expo.save(),
      live: {
        event: "expo:updated",
        changeType: "completed",
        invalidate: true,
      },
    }),
    "Expo completed successfully",
  );
}

export async function deleteExpo(req, res) {
  const deleted = await applicationTransaction(
    async (session) => {
      const expo = await readOwnedExpo(req, session);
      if (expo.status !== expoStatus.DRAFT)
        rejectWrite(409, "Only draft expos can be deleted");
      if (await ExpoApplication.exists({ expo: expo.id }).session(session)) {
        rejectWrite(409, "Expo application history prevents deletion");
      }
      const links = { expo: expo.id };
      if (await Feedback.exists(links).session(session))
        rejectWrite(409, "Feedback history prevents expo deletion");
      if (await SupportTicket.exists(links).session(session))
        rejectWrite(409, "Support ticket history prevents expo deletion");
      if (await Conversation.exists(links).session(session)) {
        rejectWrite(409, "Conversation history prevents expo deletion");
      }
      if (await EventRegistration.exists(links).session(session)) {
        rejectWrite(
          409,
          "Attendee registration history prevents expo deletion",
        );
      }
      if (await Session.exists(links).session(session)) {
        rejectWrite(409, "Session history prevents expo deletion");
      }
      if (
        (await FloorPlan.exists(links).session(session)) ||
        (await Booth.exists(links).session(session)) ||
        (await BoothReservation.exists(links).session(session))
      ) {
        rejectWrite(
          409,
          "Floor plans, booths, or reservation history prevent expo deletion",
        );
      }
      return Expo.findOneAndDelete(
        { _id: expo.id, createdBy: req.user.id, status: expoStatus.DRAFT },
        { session },
      );
    },
    { standalone: true },
  );
  if (!deleted)
    return expoConflict(res, "Expo changed. Reload it and try again.");

  await removeImage(expoBanners, deleted.bannerImage);
  return res.json({
    success: true,
    message: "Expo deleted successfully",
    data: {},
  });
}
