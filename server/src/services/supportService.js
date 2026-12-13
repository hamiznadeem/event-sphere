import { randomBytes } from "node:crypto";
import { notificationTypes as types } from "../constants/notificationTypes.js";
import { roles } from "../constants/roles.js";
import { ticketStatus } from "../constants/feedbackSupport.js";
import BoothReservation from "../models/BoothReservation.js";
import EventRegistration from "../models/EventRegistration.js";
import Exhibitor from "../models/Exhibitor.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import SupportReply from "../models/SupportReply.js";
import SupportTicket from "../models/SupportTicket.js";
import User from "../models/User.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";
import { lockRegistrationExpo } from "./eventRegistrationWrites.js";
import { saveNotices } from "./notificationService.js";
import { lockSignedInUser } from "./participantAccess.js";

export async function supportQueueScope(adminId) {
  const expoIds = await Expo.distinct("_id", { createdBy: adminId });
  return { expo: { $in: [null, ...expoIds] } };
}

async function verifyExpoRelationship(expo, user, session) {
  if (user.role === roles.ATTENDEE) {
    const currentPublic = await Expo.exists({
      _id: expo.id,
      ...publicExpoFilter(),
    }).session(session);
    if (
      currentPublic ||
      (await EventRegistration.exists({
        expo: expo.id,
        attendee: user.id,
      }).session(session))
    )
      return;
  } else {
    const profile = await Exhibitor.findOne({ user: user.id })
      .select("_id")
      .session(session);
    if (profile) {
      const participation = { expo: expo.id, exhibitor: profile.id };
      if (
        (await ExpoApplication.exists(participation).session(session)) ||
        (await BoothReservation.exists(participation).session(session))
      )
        return;
    }
  }
  rejectWrite(404, "Support Expo not found");
}

async function responsibleAdmin(ticket, expo, session) {
  if (expo) return expo.createdBy;
  const active = { isActive: true, role: roles.ADMIN };
  if (
    ticket.assignedTo &&
    (await User.exists({ ...active, _id: ticket.assignedTo }).session(session))
  )
    return ticket.assignedTo;
  const platformAdmin = await User.findOne(active)
    .sort({ createdAt: 1, _id: 1 })
    .select("_id")
    .session(session);
  return platformAdmin?._id;
}

function ticketNotice(
  ticket,
  recipients,
  type,
  actor,
  session,
  eventId = ticket.__v,
) {
  return saveNotices(
    recipients.filter((id) => id && String(id) !== actor.id),
    type,
    {
      expo: ticket.expo,
      sender: actor.id,
      relatedType: "supportTicket",
      relatedId: ticket.id,
      key: type + ":" + ticket.id + ":" + eventId,
    },
    session,
  );
}

export async function openTicket(
  user,
  { expoId, category, subject, description },
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await applicationTransaction(async (session) => {
        const expo = expoId
          ? await lockRegistrationExpo(expoId, session)
          : null;
        if (expo) await verifyExpoRelationship(expo, user, session);
        await lockSignedInUser(user, session);
        const [ticket] = await SupportTicket.create(
          [
            {
              ticketNumber:
                "ES-TKT-" + randomBytes(6).toString("hex").toUpperCase(),
              createdBy: user.id,
              expo: expo?.id ?? null,
              category,
              subject,
              description,
            },
          ],
          { session },
        );
        const admin = await responsibleAdmin(ticket, expo, session);
        const notices = await ticketNotice(
          ticket,
          [admin],
          types.SUPPORT_TICKET_CREATED,
          user,
          session,
        );
        return { ticket, notices };
      });
    } catch (error) {
      if (error.code !== 11000 || !error.keyPattern?.ticketNumber) throw error;
    }
  }
  rejectWrite(503, "Could not generate a ticket number. Try again.");
}

export async function requireTicket(
  user,
  ticketId,
  access = "participant",
  session = null,
) {
  const filter = { _id: ticketId };
  if (access === "owner") filter.createdBy = user.id;
  const ticket = await SupportTicket.findOne(filter).session(session);
  if (!ticket) rejectWrite(404, "Support ticket not found");
  const owner = ticket.createdBy.equals(user.id);
  if (user.role !== roles.ADMIN && !owner)
    rejectWrite(404, "Support ticket not found");
  let expo = null;
  if (ticket.expo && (session || !owner)) {
    expo = await Expo.findById(ticket.expo)
      .select("createdBy title")
      .session(session);
    if (!expo) rejectWrite(404, "Support ticket not found");
  }
  const manager =
    user.role === roles.ADMIN &&
    (!ticket.expo || expo?.createdBy.equals(user.id));
  if ((!owner && !manager) || (access === "manager" && !manager))
    rejectWrite(404, "Support ticket not found");
  return { ticket, expo, manager };
}

const adminTransitions = {
  [ticketStatus.OPEN]: [ticketStatus.IN_PROGRESS, ticketStatus.RESOLVED],
  [ticketStatus.IN_PROGRESS]: [ticketStatus.RESOLVED],
};

export function changeTicket(user, ticketId, action, input = {}) {
  const adminOnly = ["status", "priority", "assign"].includes(action);
  return applicationTransaction(async (session) => {
    const { ticket, expo } = await requireTicket(
      user,
      ticketId,
      adminOnly ? "manager" : "participant",
      session,
    );
    await lockSignedInUser(user, session);
    if (ticket.status === ticketStatus.CLOSED)
      rejectWrite(409, "Closed tickets are read-only");
    let type;
    let recipient;
    const now = new Date();

    if (action === "priority") {
      ticket.priority = input.priority;
    } else if (action === "assign") {
      if (expo && !expo.createdBy.equals(input.adminId))
        rejectWrite(404, "Eligible administrator not found");
      const result = await User.updateOne(
        { _id: input.adminId, role: roles.ADMIN, isActive: true },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      if (!result.matchedCount)
        rejectWrite(404, "Eligible administrator not found");
      if (ticket.assignedTo?.equals(input.adminId))
        return { ticket, notices: [] };
      ticket.assignedTo = input.adminId;
      type = types.SUPPORT_TICKET_ASSIGNED;
      recipient = input.adminId;
    } else if (action === "status") {
      if (!adminTransitions[ticket.status]?.includes(input.status))
        rejectWrite(409, "This ticket cannot make that status transition");
      const resolving = input.status === ticketStatus.RESOLVED;
      if (resolving !== Boolean(input.resolutionNote))
        rejectWrite(
          400,
          "A resolution note is required only when resolving a ticket",
        );
      ticket.status = input.status;
      if (resolving) {
        ticket.resolvedAt = now;
        ticket.resolvedBy = user.id;
        ticket.resolutionNote = input.resolutionNote;
        type = types.SUPPORT_TICKET_RESOLVED;
        recipient = ticket.createdBy;
      }
    } else {
      if (ticket.status !== ticketStatus.RESOLVED)
        rejectWrite(409, "Only resolved tickets can be reopened or closed");
      if (action === "reopen") {
        ticket.status = ticketStatus.IN_PROGRESS;
        type = types.SUPPORT_TICKET_REOPENED;
      } else {
        ticket.status = ticketStatus.CLOSED;
        ticket.closedAt = now;
        ticket.closedBy = user.id;
        type = types.SUPPORT_TICKET_CLOSED;
      }
      recipient = ticket.createdBy.equals(user.id)
        ? await responsibleAdmin(ticket, expo, session)
        : ticket.createdBy;
    }

    await ticket.save({ session });
    const notices = type
      ? await ticketNotice(ticket, [recipient], type, user, session)
      : [];
    return { ticket, notices };
  });
}

export function addReply(user, ticketId, message) {
  return applicationTransaction(async (session) => {
    const { ticket, expo } = await requireTicket(
      user,
      ticketId,
      "participant",
      session,
    );
    await lockSignedInUser(user, session);
    if (![ticketStatus.OPEN, ticketStatus.IN_PROGRESS].includes(ticket.status))
      rejectWrite(409, "Replies require an open or in-progress ticket");
    const createdAt = new Date(
      Math.max(Date.now(), (ticket.lastReplyAt?.getTime() ?? 0) + 1),
    );
    const [reply] = await SupportReply.create(
      [
        {
          ticket: ticket.id,
          sender: user.id,
          senderRole: user.role,
          message,
          createdAt,
        },
      ],
      { session },
    );
    ticket.lastReplyAt = createdAt;
    await ticket.save({ session });
    const recipient = ticket.createdBy.equals(user.id)
      ? await responsibleAdmin(ticket, expo, session)
      : ticket.createdBy;
    const notices = await ticketNotice(
      ticket,
      [recipient],
      types.SUPPORT_REPLY_RECEIVED,
      user,
      session,
      reply.id,
    );
    return { reply, notices };
  });
}
